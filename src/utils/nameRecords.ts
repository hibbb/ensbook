import { labelhash, namehash } from "viem/ens";
import type { NameRecord } from "../types/ensNames";
import type { UserDomainMeta } from "../types/userData";

/** Local identity and metadata are available before any network request. */
export function createNameRecord(
  label: string,
  dataSource: NameRecord["dataSource"] = "local",
  metadata?: UserDomainMeta,
): NameRecord {
  return {
    label,
    namehash: namehash(`${label}.eth`),
    labelhash: labelhash(label),
    length: label.length,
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
    level: metadata?.level || 0,
    memo: metadata?.memo || "",
  };
}
