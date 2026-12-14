// src/components/NameTable/useNameTableView.tsx

import { useMemo, useCallback, useSyncExternalStore } from "react";
import type { NameRecord } from "../../types/ensNames";
import { isRenewable, isRegistrationEligible } from "../../utils/ens";
import type { SortField, SortConfig, FilterConfig } from "./types";
import { processNameRecords } from "./utils";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  getFullUserData,
  subscribeUserData,
  saveViewState,
} from "../../services/storage/userStore";
import type { PageViewState } from "../../types/userData";

import { useOwnerStats } from "./hooks/useOwnerStats";
import { useTableStats } from "./hooks/useTableStats";

export const DEFAULT_SORT: SortConfig = { field: "status", direction: null };
export const DEFAULT_FILTER: FilterConfig = {
  statusList: [],
  memoFilter: "all",
  actionType: "all",
  lengthList: [],
  protocolType: "all",
  levelList: [],
  ownerList: [],
};

// 接收 viewStateKey
export const useNameTableView = (
  records: NameRecord[] | undefined,
  viewStateKey: string,
  showOwnerMenu: boolean,
) => {
  const { t } = useTranslation();
  const view = useSyncExternalStore(
    subscribeUserData,
    () => getFullUserData().viewStates[viewStateKey],
  );
  const sortConfig = view?.sort ?? DEFAULT_SORT;
  const filterConfig = view?.filter ?? DEFAULT_FILTER;

  const save = useCallback(
    (updates: PageViewState) => {
      void saveViewState(viewStateKey, updates).catch(() =>
        toast.error(t("storage.save_failed")),
      );
    },
    [viewStateKey, t],
  );
  const setFilterConfig = (filter: FilterConfig) => save({ filter });

  const isViewStateDirty = useMemo(() => {
    const isSortDirty = (() => {
      if (sortConfig.direction === null && DEFAULT_SORT.direction === null) {
        return false;
      }
      return (
        sortConfig.field !== DEFAULT_SORT.field ||
        sortConfig.direction !== DEFAULT_SORT.direction
      );
    })();

    const isFilterDirty =
      filterConfig.memoFilter !== DEFAULT_FILTER.memoFilter ||
      filterConfig.actionType !== DEFAULT_FILTER.actionType ||
      filterConfig.protocolType !== DEFAULT_FILTER.protocolType ||
      (filterConfig.statusList?.length || 0) > 0 ||
      (filterConfig.lengthList?.length || 0) > 0 ||
      (filterConfig.levelList?.length || 0) > 0 ||
      (filterConfig.ownerList?.length || 0) > 0;

    return isSortDirty || isFilterDirty;
  }, [sortConfig, filterConfig]);

  const resetViewState = useCallback(() => {
    save({ sort: DEFAULT_SORT, filter: DEFAULT_FILTER });
  }, [save]);

  const baseRecords = useMemo(() => records || [], [records]);

  const passOthers = useCallback(
    (r: NameRecord, exclude: string[]) => {
      const {
        statusList,
        actionType,
        lengthList,
        protocolType,
        memoFilter,
        levelList,
        ownerList,
      } = filterConfig;

      if (
        !exclude.includes("status") &&
        statusList.length > 0 &&
        !statusList.includes(r.status)
      )
        return false;

      if (!exclude.includes("action")) {
        if (actionType === "renew" && (r.stale || !isRenewable(r.status)))
          return false;
        if (actionType === "register" && !isRegistrationEligible(r))
          return false;
      }

      if (
        !exclude.includes("length") &&
        lengthList.length > 0 &&
        !lengthList.includes(r.length)
      )
        return false;

      if (
        !exclude.includes("protocol") &&
        protocolType !== "all" &&
        r.protocol !== protocolType
      )
        return false;

      if (!exclude.includes("memo")) {
        const hasMemo = !!r.memo && r.memo.trim().length > 0;
        if (memoFilter === "with_memo" && !hasMemo) return false;
        if (memoFilter === "no_memo" && hasMemo) return false;
      }

      if (
        !exclude.includes("level") &&
        levelList.length > 0 &&
        !levelList.includes(r.level || 0)
      )
        return false;

      if (!exclude.includes("owner") && ownerList.length > 0) {
        if (!r.owner || !ownerList.includes(r.owner.toLowerCase()))
          return false;
      }

      return true;
    },
    [filterConfig],
  );

  const { statusCounts, actionCounts, nameCounts, levelCounts } = useTableStats(
    {
      baseRecords,
      passOthers,
    },
  );

  const { ownerCounts, ownerStats } = useOwnerStats({
    baseRecords,
    passOthers,
    enabled: showOwnerMenu,
  });

  const processedRecords = useMemo(
    () => processNameRecords(baseRecords, sortConfig, filterConfig),
    [baseRecords, sortConfig, filterConfig],
  );

  const handleSort = useCallback(
    (field: SortField) => {
      const first = field === "registered" ? "desc" : "asc";
      const current = sortConfig.field === field ? sortConfig.direction : null;
      const direction = !current
        ? first
        : current === first
          ? first === "asc"
            ? "desc"
            : "asc"
          : null;
      save({ sort: { field, direction } });
    },
    [sortConfig, save],
  );

  return {
    processedRecords,
    sortConfig,
    filterConfig,
    handleSort,
    setFilterConfig,
    statusCounts,
    actionCounts,
    nameCounts,
    isViewStateDirty,
    resetViewState,
    levelCounts,
    ownerCounts,
    ownerStats,
  };
};
