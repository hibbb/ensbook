import { PREMIUM_PERIOD_DURATION } from "../../config/constants";
import type { NameRecord } from "../../types/ensNames";
import { timestamp } from "../../utils/lifecycle";

// Use the table's confirmed stage and deadlines, even while the next block is pending.
export function stageEnd(record: NameRecord) {
  switch (record.status) {
    case "Active":
      return timestamp(record.expiryTime);
    case "Grace":
      return timestamp(record.releaseTime);
    case "Premium": {
      const release = timestamp(record.releaseTime);
      return release ? release + PREMIUM_PERIOD_DURATION : 0;
    }
    default:
      return 0;
  }
}

export function timeline(record: NameRecord, now: number) {
  if (record.status === "Unknown") return [];
  const points = [
    { key: "reg_time", time: timestamp(record.registeredTime) },
    { key: "exp_time", time: timestamp(record.expiryTime) },
    { key: "release_time", time: timestamp(record.releaseTime) },
    { key: "current_time", time: timestamp(now) },
  ];
  if (record.status === "Premium") {
    points.push({ key: "premium_end", time: stageEnd(record) });
  }
  return points.filter((p) => p.time > 0).sort((a, b) => a.time - b.time);
}
