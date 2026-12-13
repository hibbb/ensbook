import { zeroAddress } from "viem";
import { publicClient } from "../../utils/client";
import { MAINNET_CONTRACTS as contracts } from "../../config/contracts";
import { GRACE_PERIOD_DURATION } from "../../config/constants";
import type { NameRecord } from "../../types/ensNames";
import {
  ethRegistrarAbi,
  ensNameWrapperAbi,
  ensV2EthRegistryAbi,
} from "../../abis";
import { lifecycle, timestamp, V2_GRACE } from "../../utils/lifecycle";
import { createNameRecord } from "../../utils/nameRecords";

export async function fetchNameRecordsRPC(
  labels: string[],
): Promise<NameRecord[]> {
  const records = labels.map((label) => createNameRecord(label, "rpc"));
  if (!records.length) return records;
  try {
    // Keep lifecycle independent of optional ownership reads, at one block.
    const block = await publicClient.getBlock({ blockTag: "latest" });
    records.forEach((record) => {
      record.blockNumber = block.number.toString();
    });
    const now = Number(block.timestamp);
    const calls = records.flatMap((r) => {
      const args = [BigInt(r.labelhash)] as const;
      return [
        {
          address: contracts.ENS_V2_ETH_REGISTRY,
          abi: ensV2EthRegistryAbi,
          functionName: "getState",
          args,
        },
        {
          address: contracts.ETH_REGISTRAR,
          abi: ethRegistrarAbi,
          functionName: "nameExpires",
          args,
        },
      ] as const;
    });
    const results = await publicClient.multicall({
      contracts: calls,
      blockNumber: block.number,
      allowFailure: true,
    });
    if (
      results.every((result, i) => i % 2 !== 0 || result.status !== "success")
    ) {
      throw new Error("ENS registry lookup failed");
    }
    records.forEach((r, i) => {
      const [state, legacyExpiry] = results
        .slice(2 * i, 2 * i + 2)
        .map((result) => result.result);
      if (!state || typeof state !== "object" || !("latestOwner" in state)) {
        r.stale = true;
        return;
      }
      const expiry = timestamp(state.expiry);
      const latestOwner = state.latestOwner.toLowerCase();
      if (state.status !== 0 && state.status !== 1 && state.status !== 2)
        return;
      // ETHRegistrar._checkGrace uses the registry status and raw slot expiry.
      if (state.status !== 0 || r.length < 3)
        r.registrationEligibility = "ineligible";
      else if (state.expiry === 0n || expiry > 0)
        r.registrationEligibility =
          now >= expiry + V2_GRACE ? "eligible" : "ineligible";

      if (
        state.status === 2 ||
        (state.status === 0 && state.expiry > 0n && latestOwner !== zeroAddress)
      ) {
        r.protocol = "v2";
        r.v2State = state.status === 2 ? "registered" : "absent";
        r.status = lifecycle(expiry, V2_GRACE, now);
        r.expiryTime = expiry;
        r.releaseTime = expiry ? expiry + V2_GRACE : 0;
        // Expired V2 names retain their token ID for renewal and market observation.
        r.tokenId = state.tokenId.toString();
        if (state.status === 2 || r.status === "Grace") {
          r.owner = latestOwner === zeroAddress ? null : latestOwner;
        }
        return;
      }
      const reserved = state.status === 1;
      r.v2State = reserved ? "reserved" : "absent";
      if (typeof legacyExpiry !== "bigint") {
        r.stale = true;
        if (!reserved) r.registrationEligibility = "unknown";
        return;
      }
      const v1Expiry = timestamp(legacyExpiry);
      if (
        !reserved &&
        state.expiry > 0n &&
        (!v1Expiry || v1Expiry + GRACE_PERIOD_DURATION !== expiry + V2_GRACE)
      ) {
        // An expired reservation still observes the registrar grace period.
        r.status = lifecycle(expiry, V2_GRACE, now);
        r.expiryTime = expiry;
        r.releaseTime = expiry ? expiry + V2_GRACE : 0;
      } else if (v1Expiry) {
        r.protocol = "v1";
        r.expiryTime = v1Expiry;
        r.releaseTime = v1Expiry + GRACE_PERIOD_DURATION;
        r.status = lifecycle(v1Expiry, GRACE_PERIOD_DURATION, now);
      } else if (
        !reserved &&
        state.expiry === 0n &&
        (legacyExpiry === 0n ||
          legacyExpiry === (1n << 64n) - 1n - BigInt(GRACE_PERIOD_DURATION))
      ) {
        // Graveyard cleanup can replace the legacy expiry with uint64.max minus grace.
        if (r.registrationEligibility === "eligible") r.status = "Available";
      } else if (!reserved) r.registrationEligibility = "unknown";
    });
  } catch {
    throw new Error("ENS RPC name lookup failed");
  }
  return records;
}

export type NameOwnership = Pick<
  NameRecord,
  "label" | "owner" | "wrapped" | "v1WrapperState" | "status" | "expiryTime"
> & { blockNumber: string };

export async function fetchNameOwnersRPC(
  records: NameRecord[],
): Promise<NameOwnership[]> {
  const groups = new Map<string, NameRecord[]>();
  for (const record of records) {
    if (
      record.protocol !== "v1" ||
      !record.blockNumber ||
      (record.status !== "Active" && record.status !== "Grace")
    )
      continue;
    const group = groups.get(record.blockNumber) || [];
    group.push(record);
    groups.set(record.blockNumber, group);
  }

  const owners: NameOwnership[] = [];
  try {
    for (const [blockNumber, group] of groups) {
      const results = await publicClient.multicall({
        contracts: group.flatMap(
          (record) =>
            [
              {
                address: contracts.ETH_REGISTRAR,
                abi: ethRegistrarAbi,
                functionName: "ownerOf",
                args: [BigInt(record.labelhash)],
              },
              {
                address: contracts.ENS_NAME_WRAPPER,
                abi: ensNameWrapperAbi,
                functionName: "getData",
                args: [BigInt(record.namehash)],
              },
            ] as const,
        ),
        blockNumber: BigInt(blockNumber),
        allowFailure: true,
      });
      if (results.every((result) => result.status === "failure")) {
        throw new Error("ENS ownership reads failed");
      }
      group.forEach((record, index) => {
        const holder = results[2 * index]?.result;
        const wrappedData = results[2 * index + 1]?.result;
        const wrappedHolder = wrappedData?.[0];
        const ownership: NameOwnership = {
          label: record.label,
          blockNumber,
          status: record.status,
          expiryTime: record.expiryTime,
          owner: null,
          wrapped: false,
          v1WrapperState: "unknown",
        };
        if (typeof holder === "string" && holder !== zeroAddress) {
          ownership.wrapped =
            holder.toLowerCase() === contracts.ENS_NAME_WRAPPER.toLowerCase();
          ownership.v1WrapperState = ownership.wrapped
            ? "wrapped"
            : "unwrapped";
          const owner = ownership.wrapped ? wrappedHolder : holder;
          ownership.owner =
            typeof owner === "string" && owner !== zeroAddress
              ? owner.toLowerCase()
              : null;
        } else if (
          record.status === "Grace" &&
          record.releaseTime > 0 &&
          typeof wrappedHolder === "string" &&
          wrappedHolder !== zeroAddress &&
          timestamp(wrappedData?.[2]) === record.releaseTime
        ) {
          // Registrar.ownerOf reverts at expiry. The wrapper retains the
          // holder through grace; match its expiry to this registration.
          ownership.wrapped = true;
          ownership.v1WrapperState = "wrapped";
          ownership.owner = wrappedHolder.toLowerCase();
        }
        owners.push(ownership);
      });
    }
  } catch {
    throw new Error("ENS ownership lookup failed");
  }
  return owners;
}
