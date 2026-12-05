import {
  GRACE_PERIOD_DURATION,
  PREMIUM_PERIOD_DURATION,
} from "../config/constants";
import type { NameRecord } from "../types/ensNames";

export const V2_GRACE = 28 * 86400;

// Leave room for the grace and premium dates within the ECMAScript Date range.
export function timestamp(value: unknown): number {
  if (
    typeof value !== "bigint" &&
    typeof value !== "number" &&
    !(typeof value === "string" && /^\d+$/.test(value))
  )
    return 0;
  const n = Number(value);
  return Number.isSafeInteger(n) &&
    n > 0 &&
    n <= 8640000000000 - GRACE_PERIOD_DURATION - PREMIUM_PERIOD_DURATION
    ? n
    : 0;
}

export function lifecycle(
  expiry: number,
  grace = GRACE_PERIOD_DURATION,
  now = Math.floor(Date.now() / 1000),
): NameRecord["status"] {
  if (!timestamp(expiry)) return "Unknown";
  if (now < expiry) return "Active";
  if (now < expiry + grace) return "Grace";
  if (now < expiry + grace + PREMIUM_PERIOD_DURATION) return "Premium";
  return "Released";
}
