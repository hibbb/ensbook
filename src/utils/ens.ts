import type { NameRecord } from "../types/ensNames";
import { MAINNET_CONTRACTS } from "../config/contracts";
import { PREMIUM_PERIOD_DURATION } from "../config/constants";
import { timestamp } from "./lifecycle";

export const ensAppUrl = (
  label: string,
  page?: "register" | "renew" | "renew-v1",
) =>
  `https://app.ens.domains/${page ? `${page}/` : ""}${encodeURIComponent(label)}.eth`;

export function ensActionUrl(
  record: Pick<
    NameRecord,
    "label" | "protocol" | "status" | "registrationEligibility" | "stale"
  >,
): string | null {
  if (record.stale) return null;
  if (isRenewable(record.status)) {
    if (record.protocol === "v1") return ensAppUrl(record.label, "renew-v1");
    if (record.protocol === "v2") return ensAppUrl(record.label, "renew");
    // Let the official name page route renewal when the protocol is unknown.
    return ensAppUrl(record.label);
  }
  return isRegistrationEligible(record)
    ? ensAppUrl(record.label, "register")
    : null;
}

export function currentAsset(record: NameRecord) {
  if (record.stale || !isRenewable(record.status)) return null;
  if (
    record.protocol === "v2" &&
    (record.v2State === "registered" ||
      (record.status === "Grace" && record.v2State === "absent")) &&
    record.tokenId &&
    /^\d+$/.test(record.tokenId)
  ) {
    return {
      contract: MAINNET_CONTRACTS.ENS_V2_ETH_REGISTRY,
      tokenId: record.tokenId,
    };
  }
  if (record.protocol !== "v1" || record.v1WrapperState === "unknown")
    return null;
  const wrapped = record.v1WrapperState === "wrapped";
  const hex = wrapped ? record.namehash : record.labelhash;
  if (!/^0x[0-9a-f]{64}$/i.test(hex)) return null;
  return {
    contract: wrapped
      ? MAINNET_CONTRACTS.ENS_NAME_WRAPPER
      : MAINNET_CONTRACTS.ETH_REGISTRAR,
    tokenId: BigInt(hex).toString(),
  };
}

export const isActive = (status?: string) => status === "Active";
export const isGrace = (status?: string) => status === "Grace";
export const isReleased = (status?: string) => status === "Released";
export const isAvailable = (status?: string) => status === "Available";

export const isRenewable = (status?: string) =>
  status === "Active" || status === "Grace";

export const isRegistrationEligible = (
  record: Pick<NameRecord, "status" | "registrationEligibility" | "stale">,
) =>
  !record.stale &&
  record.status !== "Unknown" &&
  record.registrationEligibility === "eligible";

/** USD estimate using the existing decay curve, separate from a contract quote. */
export const estimatePremiumUsd = (
  releaseTime: number,
  now: number,
): number | null => {
  if (!timestamp(releaseTime) || !timestamp(now) || now < releaseTime)
    return null;
  if (now >= releaseTime + PREMIUM_PERIOD_DURATION) return 0;

  const START_PRICE = 100_000_000;
  const offset = START_PRICE * 2 ** (-PREMIUM_PERIOD_DURATION / 86400);
  const daysPassed = (now - releaseTime) / 86400;
  return Math.max(START_PRICE * 2 ** -daysPassed - offset, 0);
};
