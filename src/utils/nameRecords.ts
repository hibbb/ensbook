import { labelhash, namehash } from "viem/ens";
import type { NameRecord } from "../types/ensNames";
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

/** Compare chain snapshots by their block, independent of cache update times. */
export function collectSnapshot(
  latest: Map<string, NameRecord>,
  record: NameRecord,
) {
  if (
    record.dataSource !== "rpc" ||
    !record.blockNumber ||
    (record.stale && record.status === "Unknown")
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

export function retainFailedSnapshots(
  current: NameRecord[],
  previous: NameRecord[],
  cached: Map<string, NameRecord>,
) {
  const latest = new Map(cached);
  for (const record of previous) collectSnapshot(latest, record);
  return current.map((record) => {
    const last = record.stale && latest.get(record.label);
    return last ? { ...last, stale: true } : record;
  });
}
