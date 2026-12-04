import { labelhash, namehash } from "viem/ens";
import { zeroAddress } from "viem";
import { publicClient } from "../../utils/client";
import { MAINNET_CONTRACTS as contracts } from "../../config/contracts";
import { GRACE_PERIOD_DURATION } from "../../config/constants";
import { getFullUserData } from "../storage/userStore";
import type { NameRecord } from "../../types/ensNames";
import {
  ethRegistrarAbi,
  ensNameWrapperAbi,
  ensV2EthRegistryAbi,
} from "../../wagmi-generated";
import { lifecycle, timestamp, V2_GRACE } from "../../utils/lifecycle";

export async function fetchNameRecordsRPC(
  labels: string[],
): Promise<NameRecord[]> {
  const metadata = getFullUserData().metadata;
  const records: NameRecord[] = labels.map((label) => ({
    label,
    namehash: namehash(label + ".eth"),
    labelhash: labelhash(label),
    length: label.length,
    status: "Unknown",
    registrationEligibility: "unknown",
    protocol: "unknown",
    v2State: "unknown",
    v1WrapperState: "unknown",
    dataSource: "rpc",
    wrapped: false,
    owner: null,
    registeredTime: 0,
    expiryTime: 0,
    releaseTime: 0,
    level: metadata[label]?.level || 0,
    memo: metadata[label]?.memo || "",
  }));
  if (!records.length) return records;
  try {
    // Pin all chunks to one block so migration or re-registration cannot mix owners and expiries.
    const block = await publicClient.getBlock({ blockTag: "latest" });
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
        {
          address: contracts.ETH_REGISTRAR,
          abi: ethRegistrarAbi,
          functionName: "ownerOf",
          args,
        },
        {
          address: contracts.ENS_NAME_WRAPPER,
          abi: ensNameWrapperAbi,
          functionName: "ownerOf",
          args: [BigInt(r.namehash)],
        },
      ] as const;
    });
    const results = await publicClient.multicall({
      contracts: calls,
      blockNumber: block.number,
      allowFailure: true,
    });
    if (
      results.every((result, i) => i % 4 !== 0 || result.status !== "success")
    ) {
      throw new Error("ENS registry lookup failed");
    }
    records.forEach((r, i) => {
      const [state, legacyExpiry, holder, wrappedHolder] = results
        .slice(4 * i, 4 * i + 4)
        .map((result) => result.result);
      if (!state || typeof state !== "object" || !("latestOwner" in state))
        return;
      const expiry = timestamp(state.expiry);
      const latestOwner = state.latestOwner.toLowerCase();
      if (state.status !== 0 && state.status !== 1 && state.status !== 2)
        return;
      // ETHRegistrar._checkGrace uses the registry status and raw slot expiry.
      if (state.status !== 0) r.registrationEligibility = "ineligible";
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
        if (state.status === 2) {
          r.owner = latestOwner === zeroAddress ? null : latestOwner;
          r.tokenId = state.tokenId.toString();
        }
        return;
      }
      const reserved = state.status === 1;
      r.v2State = reserved ? "reserved" : "absent";
      if (typeof legacyExpiry !== "bigint" && !state.expiry) {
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
        if (
          (r.status === "Active" || r.status === "Grace") &&
          typeof holder === "string" &&
          holder !== zeroAddress
        ) {
          r.wrapped =
            holder.toLowerCase() === contracts.ENS_NAME_WRAPPER.toLowerCase();
          r.v1WrapperState = r.wrapped ? "wrapped" : "unwrapped";
          const owner = r.wrapped ? wrappedHolder : holder;
          r.owner =
            typeof owner === "string" && owner !== zeroAddress
              ? owner.toLowerCase()
              : null;
        }
      } else if (
        !reserved &&
        state.expiry === 0n &&
        (legacyExpiry === 0n ||
          legacyExpiry === (1n << 64n) - 1n - BigInt(GRACE_PERIOD_DURATION))
      ) {
        // Graveyard cleanup can replace the legacy expiry with uint64.max minus grace.
        r.status = "Available";
      } else if (!reserved) r.registrationEligibility = "unknown";
    });
  } catch {
    throw new Error("ENS RPC name lookup failed");
  }
  return records;
}
