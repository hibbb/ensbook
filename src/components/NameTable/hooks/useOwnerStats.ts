// src/components/NameTable/hooks/useOwnerStats.ts

import { useMemo } from "react";
import type { NameRecord } from "../../../types/ensNames";
import { truncateAddress } from "../../../utils/format";
import { useOwnerPrimaryNames } from "../../../hooks/usePrimaryNames";

interface UseOwnerStatsProps {
  baseRecords: NameRecord[];
  passOthers: (r: NameRecord, exclude: string[]) => boolean;
  enabled: boolean;
}

const EMPTY_OWNERS = { list: [], stats: { total: 0, displayed: 0 } };

export const useOwnerStats = ({
  baseRecords,
  passOthers,
  enabled,
}: UseOwnerStatsProps) => {
  // 1. 计算原始排序列表
  const rawSortedOwners = useMemo(() => {
    if (!enabled) return EMPTY_OWNERS;
    const ownerMap = new Map<
      string,
      { count: number; label: string; address: string }
    >();

    baseRecords
      .filter((r) => passOthers(r, ["owner"]))
      .forEach((r) => {
        if (!r.owner) return;
        const key = r.owner.toLowerCase();

        let current = ownerMap.get(key);
        if (!current) {
          current = {
            count: 0,
            label: "",
            address: key,
          };
          current.label = truncateAddress(r.owner);
        }

        current.count += 1;
        ownerMap.set(key, current);
      });

    const totalOwnersCount = ownerMap.size;

    const allOwners = Array.from(ownerMap.values()).sort((a, b) => {
      return b.count - a.count;
    });

    return {
      list: allOwners.slice(0, 50),
      stats: {
        total: totalOwnersCount,
        displayed: allOwners.slice(0, 50).length,
      },
    };
  }, [baseRecords, passOthers, enabled]);

  const addresses = useMemo(
    () => rawSortedOwners.list.map((owner) => owner.address),
    [rawSortedOwners.list],
  );
  const resolvedOwnerNames = useOwnerPrimaryNames(addresses, enabled);

  // 3. 合并最终结果
  const ownerCounts = useMemo(() => {
    return rawSortedOwners.list.map((item) => {
      const resolvedName = resolvedOwnerNames.get(item.address);
      return {
        ...item,
        label: resolvedName || item.label,
      };
    });
  }, [rawSortedOwners.list, resolvedOwnerNames]);

  return {
    ownerCounts,
    ownerStats: rawSortedOwners.stats,
  };
};
