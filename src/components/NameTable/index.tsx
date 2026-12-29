// src/components/NameTable/index.tsx

import React, {
  useState,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useCallback,
} from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TableHeader } from "./TableHeader";
import { NameDashboard } from "./NameDashboard";
import { TableRow } from "./TableRow";
import { SkeletonRow } from "./SkeletonRow";
import { Pagination } from "../ui/Pagination";
import { ViewStateReset } from "./ViewStateReset";
import { usePrimaryNames } from "../../hooks/usePrimaryNames";
import type { NameRecord } from "../../types/ensNames";
import type {
  SortField,
  SortConfig,
  FilterConfig,
  DeleteSelection,
} from "./types";

import { ITEMS_PER_PAGE } from "../../config/constants";
import { useOwnerStats } from "./hooks/useOwnerStats";
import { useTableColumns, widths } from "./hooks/useTableColumns";
import { pageAfterCountChange } from "./utils";

interface NameTableProps {
  compact: boolean;
  records: NameRecord[] | undefined | null;
  isLoading: boolean;
  loadingLabels?: ReadonlySet<string>;
  ownerLoadingLabels?: ReadonlySet<string>;
  sortConfig: SortConfig;
  onSort: (field: SortField) => void;
  filterConfig: FilterConfig;
  onFilterChange: (config: FilterConfig) => void;
  onDelete?: (record: NameRecord) => Promise<void>;
  onAddToHome?: (record: NameRecord) => void;
  onReminder?: (record: NameRecord) => void;
  skeletonRows?: number;
  totalRecordsCount?: number;
  statusCounts?: Record<string, number>;
  actionCounts?: { all: number; register: number; renew: number };
  onBatchDelete?: (selection: DeleteSelection) => void;
  nameCounts?: {
    lengthCounts: Record<number, number>;
    availableLengths: number[];
    protocolCounts: Record<FilterConfig["protocolType"], number>;
    memosCount?: number;
    memoTotal?: number;
  };
  levelCounts?: Record<number, number>;
  isViewStateDirty?: boolean;
  onResetViewState?: () => void;
  onLevelChange?: (record: NameRecord, newLevel: number) => void;
  baseRecords: NameRecord[];
  passOthers: (record: NameRecord, exclude: string[]) => boolean;
  isOwnerColumnReadOnly?: boolean;
  showCollectionTags?: boolean;
}

const NameTableComponent = (props: NameTableProps) => {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [currentPage, setCurrentPage] = useState(1);
  const [selection, setSelection] = useState<{
    namehash: string;
    pathname: string;
    page: number;
    trigger: HTMLButtonElement;
  } | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const closeDashboard = useCallback(() => setSelection(null), []);
  const { pathname } = useLocation();
  const pageSize = ITEMS_PER_PAGE;
  const { t } = useTranslation();

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const safeRecords = useMemo(() => props.records || [], [props.records]);

  // Store notifications can arrive before React commits the click's state updates.
  const pendingDeletes = useRef(new Set<string>());
  const { onDelete } = props;
  const deleteRow =
    onDelete &&
    (async (record: NameRecord) => {
      pendingDeletes.current.add(record.label);
      try {
        await onDelete(record);
      } finally {
        pendingDeletes.current.delete(record.label);
      }
    });

  const filterKey = JSON.stringify(props.filterConfig);
  const previousView = useRef({ filterKey, count: safeRecords.length });
  useLayoutEffect(() => {
    const previous = previousView.current;
    const count = safeRecords.length;
    if (filterKey === previous.filterKey && count === previous.count) return;
    previousView.current = { filterKey, count };
    if (currentPage === 1) return;
    setCurrentPage(
      filterKey === previous.filterKey && count < previous.count
        ? pageAfterCountChange(currentPage, safeRecords, pendingDeletes.current)
        : 1,
    );
  }, [filterKey, safeRecords, currentPage]);

  const paginatedBasicRecords = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize;
    return safeRecords.slice(startIndex, startIndex + pageSize);
  }, [safeRecords, currentPage, pageSize]);

  const { columns, count, control, status, minWidth, viewport } =
    useTableColumns(
      paginatedBasicRecords,
      props.compact,
      props.showCollectionTags,
    );
  // Horizontal overflow makes this wrapper the sticky containing scrollport.
  // Use native page stickiness whenever the table fits.
  useLayoutEffect(() => {
    const root = viewport.current;
    const table = root?.querySelector("table");
    const header = table?.tHead;
    if (!root || !table || !header) return;

    const pin = () => {
      header.style.top = Math.max(0, -root.getBoundingClientRect().top) + "px";
    };
    const measure = () => {
      const overflow = table.offsetWidth > root.clientWidth;
      root.style.overflowX = overflow ? "auto" : "visible";
      if (overflow) {
        pin();
        window.addEventListener("scroll", pin, { passive: true });
      } else {
        window.removeEventListener("scroll", pin);
        header.style.top = "";
      }
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(root);
    observer?.observe(table);
    if (!observer) window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", pin);
    };
  }, [viewport]);

  const { ownerCounts, ownerStats } = useOwnerStats({
    baseRecords: props.baseRecords,
    passOthers: props.passOthers,
    enabled: columns.owner,
  });
  const displayRecords = usePrimaryNames(
    columns.owner ? paginatedBasicRecords : undefined,
  );

  const visibleRecords = displayRecords ?? paginatedBasicRecords;
  const selectedRecord =
    selection?.pathname === pathname && selection.page === currentPage
      ? visibleRecords.find((record) => record.namehash === selection.namehash)
      : undefined;
  const hasSelection = !!selection;
  const selectedRecordIsVisible = !!selectedRecord;
  useEffect(() => {
    if (hasSelection && !selectedRecordIsVisible) closeDashboard();
  }, [hasSelection, selectedRecordIsVisible, closeDashboard]);

  // Once names are known, keep their rows visible during all background work.
  const showSkeleton = props.isLoading && safeRecords.length === 0;
  const skeletonCount = props.skeletonRows || 8;

  // 1. 明确判断是否显示分页
  // 分页显示的条件是：非 Loading 状态 且 数据量大于一页
  const showPagination = !showSkeleton && safeRecords.length > pageSize;

  // 2. 定义动态圆角类
  // 解释：
  // [&_tr:last-child_td:first-child]: 选中 tbody 中最后一行的第一个单元格 -> 左下圆角
  // [&_tr:last-child_td:last-child]:  选中 tbody 中最后一行的最后一个单元格 -> 右下圆角
  const bottomRoundedClass = !showPagination
    ? "[&_tr:last-child_td:first-child]:rounded-bl-xl [&_tr:last-child_td:last-child]:rounded-br-xl"
    : "";

  const { compact } = props;

  return (
    <div
      ref={tableRef}
      tabIndex={-1}
      className="rounded-xl border border-gray-100 relative flex flex-col"
    >
      <div ref={viewport} className="overflow-x-auto rounded-t-xl">
        <table
          style={{ minWidth: `${minWidth}rem` }}
          className={`w-full table-fixed border-separate border-spacing-x-0 border-spacing-y-px bg-background [&_td]:p-0 [&_th]:p-0 [&_td>div]:py-2 ${compact ? "[&_td>div]:px-1 [&_th>div]:px-1 [&_th>div]:py-2" : "[&_td>div]:px-2 [&_th>div]:px-2 [&_th>div]:py-3"} ${bottomRoundedClass}`}
        >
          <colgroup>
            <col style={{ width: `${control}rem` }} />
            <col />
            <col style={{ width: `${status}rem` }} />
            {columns.owner && <col style={{ width: `${widths.owner}rem` }} />}
            {columns.market && <col style={{ width: `${widths.market}rem` }} />}
            {columns.action && <col style={{ width: `${widths.action}rem` }} />}
            {columns.info && <col style={{ width: `${widths.info}rem` }} />}
            <col style={{ width: `${control}rem` }} />
          </colgroup>
          <TableHeader
            columns={columns}
            compact={compact}
            sortConfig={props.sortConfig}
            onSort={props.onSort}
            filterConfig={props.filterConfig}
            onFilterChange={props.onFilterChange}
            hasRecords={safeRecords.length > 0}
            onBatchDelete={props.onBatchDelete}
            onAddToHome={props.onAddToHome}
            records={safeRecords}
            filteredCount={safeRecords.length}
            totalCount={props.totalRecordsCount ?? safeRecords.length}
            statusCounts={props.statusCounts}
            actionCounts={props.actionCounts}
            nameCounts={props.nameCounts}
            levelCounts={props.levelCounts}
            ownerCounts={ownerCounts}
            ownerStats={ownerStats}
            isOwnerColumnReadOnly={props.isOwnerColumnReadOnly}
          />
          <tbody>
            {showSkeleton ? (
              Array.from({ length: skeletonCount }).map((_, i) => (
                <SkeletonRow key={i} columns={columns} />
              ))
            ) : safeRecords.length > 0 ? (
              visibleRecords.map((r, i) => (
                <TableRow
                  columns={columns}
                  key={r.namehash}
                  compact={compact}
                  record={r}
                  onOpenDashboard={({ currentTarget }) =>
                    setSelection({
                      namehash: r.namehash,
                      pathname,
                      page: currentPage,
                      trigger: currentTarget,
                    })
                  }
                  isLoading={props.loadingLabels?.has(r.label)}
                  isOwnerLoading={props.ownerLoadingLabels?.has(r.label)}
                  index={i + (currentPage - 1) * pageSize}
                  now={now}
                  onDelete={deleteRow}
                  onAddToHome={props.onAddToHome}
                  onReminder={props.onReminder}
                  onLevelChange={props.onLevelChange}
                  isOwnerColumnReadOnly={props.isOwnerColumnReadOnly}
                  showCollectionTags={props.showCollectionTags}
                />
              ))
            ) : (
              <tr>
                <td colSpan={count}>
                  <div className="px-6 py-24 text-center">
                    <div className="text-gray-300 text-4xl mb-3">∅</div>
                    <p className="text-gray-400 text-sm">{t("table.empty")}</p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {!showSkeleton && safeRecords.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalCount={safeRecords.length}
          pageSize={pageSize}
          onPageChange={setCurrentPage}
        />
      )}

      <ViewStateReset
        isVisible={!!props.isViewStateDirty}
        onReset={props.onResetViewState || (() => {})}
        totalCount={props.totalRecordsCount ?? safeRecords.length}
        filteredCount={safeRecords.length}
      />
      {selection && selectedRecord && (
        <NameDashboard
          key={selectedRecord.namehash}
          record={selectedRecord}
          now={now}
          isLoading={!!props.loadingLabels?.has(selectedRecord.label)}
          isOwnerLoading={!!props.ownerLoadingLabels?.has(selectedRecord.label)}
          index={
            (currentPage - 1) * pageSize +
            visibleRecords.indexOf(selectedRecord)
          }
          showCollectionTags={props.showCollectionTags}
          canViewPortfolio={!props.isOwnerColumnReadOnly}
          onLevelChange={
            props.onLevelChange &&
            ((level) => props.onLevelChange?.(selectedRecord, level))
          }
          onDelete={deleteRow}
          onAddToHome={props.onAddToHome}
          onReminder={
            props.onReminder &&
            ((record) => {
              closeDashboard();
              props.onReminder?.(record);
            })
          }
          onClose={closeDashboard}
          trigger={selection.trigger}
          fallbackFocusRef={tableRef}
        />
      )}
    </div>
  );
};

export const NameTable = React.memo(NameTableComponent);
