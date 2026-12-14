import { labelhash, namehash } from "viem/ens";
import { isAddress, zeroAddress } from "viem";
import type { NameRecord } from "../types/ensNames";
import type { NameHistory } from "../services/graph/fetchNameRecords";
import type { NameOwnership } from "../services/rpc/fetchNameRecords";
import { MAINNET_CONTRACTS } from "../config/contracts";
import { GRACE_PERIOD_DURATION } from "../config/constants";
import { lifecycle } from "./lifecycle";
import { isRenewable } from "./ens";
import { labelLength } from "./labels";

/** Local identity and metadata are available before any network request. */
export function createNameRecord(
  label: string,
  dataSource: NameRecord["dataSource"] = "local",
): NameRecord {
  return {
    label,
    namehash: namehash(`${label}.eth`),
    labelhash: labelhash(label),
    length: labelLength(label),
    status: "Unknown",
    registrationEligibility: "unknown",
    protocol: "unknown",
    v1WrapperState: "unknown",
    v2State: "unknown",
    dataSource,
    owner: null,
    wrapped: false,
    registeredTime: 0,
    expiryTime: 0,
    releaseTime: 0,
    level: 0,
    memo: "",
  };
}

export function enrichHistory(
  record: NameRecord,
  indexed?: NameHistory,
): NameRecord {
  if (!indexed || record.dataSource === "local") return record;
  if (
    record.v2State === "absent" &&
    record.registrationEligibility === "eligible" &&
    record.status === "Available" &&
    indexed.v1 &&
    !indexed.v2 &&
    lifecycle(indexed.v1.expiryTime) === "Released"
  ) {
    return {
      ...record,
      protocol: "v1",
      status: "Released",
      registeredTime: indexed.v1.registeredTime,
      expiryTime: indexed.v1.expiryTime,
      releaseTime: indexed.v1.expiryTime + GRACE_PERIOD_DURATION,
      owner: null,
    };
  }
  const sameVersion =
    record.protocol === "unknown" ? undefined : indexed[record.protocol];
  if (!sameVersion || sameVersion.expiryTime !== record.expiryTime)
    return record;
  const enriched = { ...record, registeredTime: sameVersion.registeredTime };
  const v1 = indexed.v1;
  const registrant =
    typeof v1?.registrant === "string"
      ? v1.registrant.toLowerCase()
      : undefined;
  const indexedBlock = v1?.indexedBlock;
  if (
    record.protocol === "v1" &&
    record.status === "Grace" &&
    !record.stale &&
    !record.owner &&
    record.v1WrapperState !== "wrapped" &&
    record.expiryTime > 0 &&
    v1?.indexedTimestamp &&
    v1.indexedTimestamp >= record.expiryTime &&
    typeof indexedBlock === "number" &&
    Number.isSafeInteger(indexedBlock) &&
    indexedBlock > 0 &&
    record.blockNumber &&
    /^\d+$/.test(record.blockNumber) &&
    BigInt(indexedBlock) <= BigInt(record.blockNumber) &&
    registrant &&
    isAddress(registrant) &&
    registrant !== zeroAddress &&
    registrant !== MAINNET_CONTRACTS.ENS_NAME_WRAPPER.toLowerCase()
  ) {
    // V1 tokens cannot transfer during grace. An index that has reached
    // this expiry, with the same expiry and no future block, can supply the
    // unwrapped registrant even though Registrar.ownerOf now reverts.
    return {
      ...enriched,
      owner: registrant,
      wrapped: false,
      v1WrapperState: "unwrapped",
    };
  }
  return enriched;
}

/** Keep pending and in-grace rows until current chain data contradicts the index. */
export function accountHoldings(
  records: NameRecord[],
  address?: string | null,
) {
  if (!address) return [];
  const owner = address.toLowerCase();
  return records.filter((record) => {
    if (record.stale || record.status === "Unknown") return true;
    if (record.status !== "Active" && record.status !== "Grace") return false;
    return !record.owner || record.owner.toLowerCase() === owner;
  });
}

export function previousNameOwnership(
  record: NameRecord,
  previous?: NameOwnership,
): NameRecord["previousOwnership"] {
  if (
    !previous?.owner ||
    previous.v1WrapperState === "unknown" ||
    record.owner ||
    record.stale ||
    record.protocol !== "v1" ||
    (record.status !== "Active" && record.status !== "Grace") ||
    previous.label !== record.label ||
    previous.status !== record.status ||
    previous.expiryTime !== record.expiryTime ||
    !record.blockNumber ||
    BigInt(previous.blockNumber) >= BigInt(record.blockNumber)
  ) {
    return undefined;
  }
  return {
    owner: previous.owner,
    blockNumber: previous.blockNumber,
    v1WrapperState: previous.v1WrapperState,
  };
}

/** Compare chain snapshots by their block, independent of cache update times. */
export function collectSnapshot(
  latest: Map<string, NameRecord>,
  record: NameRecord,
  purpose: "confirmed" | "placeholder" = "confirmed",
) {
  if (
    record.dataSource !== "rpc" ||
    !record.blockNumber ||
    // A failed row is not a confirmed fallback, but must block older
    // registration results when combining placeholders from multiple lists.
    (purpose === "confirmed" && record.stale && record.status === "Unknown")
  )
    return;
  const previous = latest.get(record.label);
  if (
    !previous?.blockNumber ||
    BigInt(record.blockNumber) > BigInt(previous.blockNumber) ||
    (record.blockNumber === previous.blockNumber && !record.stale)
  ) {
    latest.set(record.label, record);
  }
}

/** Keep the last holding for display, never a stale registration opportunity. */
export function staleSnapshot(record: NameRecord): NameRecord {
  return {
    ...record,
    stale: true,
    status: isRenewable(record.status) ? record.status : "Unknown",
    registrationEligibility: "unknown",
  };
}

export function retainFailedSnapshots(
  current: NameRecord[],
  previous: NameRecord[],
  cached: Map<string, NameRecord>,
) {
  const latest = new Map(cached);
  for (const record of previous) collectSnapshot(latest, record);
  return current.map((record) => {
    if (!record.stale) return record;
    return staleSnapshot(latest.get(record.label) ?? record);
  });
}
