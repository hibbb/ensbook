// src/components/NameTable/utils.ts

import { ITEMS_PER_PAGE } from "../../config/constants";
import { isRenewable, isRegistrationEligible } from "../../utils/ens";
import type { NameRecord } from "../../types/ensNames";
import type { SortConfig, FilterConfig } from "./types";

export function pageAfterCountChange(
  page: number,
  records: readonly Pick<NameRecord, "label">[],
  pendingDeletes: Iterable<string>,
) {
  for (const label of pendingDeletes) {
    if (records.some((record) => record.label === label)) continue;
    const lastPage = Math.max(1, Math.ceil(records.length / ITEMS_PER_PAGE));
    return Math.min(page, lastPage);
  }
  return 1;
}

export const processNameRecords = (
  records: NameRecord[] | undefined,
  sortConfig: SortConfig,
  filterConfig: FilterConfig,
): NameRecord[] => {
  if (!records) return [];

  // 1. 过滤逻辑
  const filtered = records.filter((r) => {
    // A. 所有者列表过滤 (现在是主要逻辑)
    if (filterConfig.ownerList.length > 0) {
      // Keep provisional rows in place until the new block's owner is known.
      const owner = r.owner ?? r.previousOwnership?.owner;
      if (!owner || !filterConfig.ownerList.includes(owner.toLowerCase()))
        return false;
    }

    // ... 后续逻辑保持不变 (status, action, memo, length, protocol, level)
    if (
      filterConfig.statusList.length > 0 &&
      !filterConfig.statusList.includes(r.status)
    ) {
      return false;
    }

    if (filterConfig.actionType !== "all") {
      if (
        filterConfig.actionType === "renew" &&
        (r.stale || !isRenewable(r.status))
      ) {
        return false;
      }
      if (
        filterConfig.actionType === "register" &&
        !isRegistrationEligible(r)
      ) {
        return false;
      }
    }

    if (filterConfig.memoFilter !== "all") {
      const hasMemo = !!r.memo && r.memo.trim().length > 0;
      if (filterConfig.memoFilter === "with_memo" && !hasMemo) return false;
      if (filterConfig.memoFilter === "no_memo" && hasMemo) return false;
    }

    if (
      filterConfig.lengthList.length > 0 &&
      !filterConfig.lengthList.includes(r.length)
    ) {
      return false;
    }

    if (
      filterConfig.protocolType !== "all" &&
      r.protocol !== filterConfig.protocolType
    )
      return false;

    if (
      filterConfig.levelList.length > 0 &&
      !filterConfig.levelList.includes(r.level || 0)
    ) {
      return false;
    }

    return true;
  });

  // 2. 排序逻辑
  const { field, direction } = sortConfig;
  if (!field || !direction) return filtered;

  const getSortValue = (r: NameRecord): string | number => {
    switch (field) {
      case "label":
        return r.label;
      case "length":
        return r.length;
      case "status":
        return r.expiryTime || r.releaseTime || 0;
      case "registered":
        return r.registeredTime || 0;
      case "owner":
        return (
          r.ownerPrimaryName || r.owner || r.previousOwnership?.owner || ""
        );
      case "level":
        return r.level || 0;
      default:
        return "";
    }
  };

  return [...filtered].sort((a, b) => {
    if (field === "status" || field === "registered") {
      const missingA = !getSortValue(a);
      const missingB = !getSortValue(b);
      if (missingA !== missingB) return missingA ? 1 : -1;
    }
    const valA = getSortValue(a);
    const valB = getSortValue(b);

    if (valA < valB) return direction === "asc" ? -1 : 1;
    if (valA > valB) return direction === "asc" ? 1 : -1;
    return 0;
  });
};

export function restoreFilterConfig(
  value?: Partial<FilterConfig>,
): FilterConfig {
  const strings = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  const numbers = (v: unknown): number[] =>
    Array.isArray(v)
      ? v.filter(
          (x): x is number => typeof x === "number" && Number.isFinite(x),
        )
      : [];
  return {
    statusList: strings(value?.statusList),
    ownerList: strings(value?.ownerList).map((x) => x.toLowerCase()),
    lengthList: numbers(value?.lengthList),
    levelList: numbers(value?.levelList),
    memoFilter:
      value?.memoFilter === "with_memo" || value?.memoFilter === "no_memo"
        ? value.memoFilter
        : "all",
    actionType:
      value?.actionType === "register" || value?.actionType === "renew"
        ? value.actionType
        : "all",
    // Legacy wrappedType is deliberately ignored: wrapper state cannot be
    // translated into a protocol version without changing the filter meaning.
    protocolType:
      value?.protocolType === "v1" ||
      value?.protocolType === "v2" ||
      value?.protocolType === "unknown"
        ? value.protocolType
        : "all",
  };
}

export function groupDeletionTargets(
  records: NameRecord[],
  ownerList: readonly string[] = [],
) {
  const status = new Map<string, string[]>();
  const length = new Map<number, string[]>();
  const protocol = new Map<NameRecord["protocol"], string[]>();
  for (const record of records) {
    // A display fallback must never authorize an owner-filtered deletion.
    if (
      ownerList.length &&
      (record.stale ||
        record.isPlaceholder ||
        record.dataSource !== "rpc" ||
        !record.blockNumber ||
        !record.owner ||
        !ownerList.includes(record.owner.toLowerCase()))
    )
      continue;

    if (record.dataSource !== "local" && !record.stale) {
      if (!status.has(record.status)) status.set(record.status, []);
      status.get(record.status)!.push(record.label);
      if (!protocol.has(record.protocol)) protocol.set(record.protocol, []);
      protocol.get(record.protocol)!.push(record.label);
    }
    if (!length.has(record.length)) length.set(record.length, []);
    length.get(record.length)!.push(record.label);
  }
  return { status, length, protocol };
}
