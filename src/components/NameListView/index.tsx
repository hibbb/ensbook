import { ReminderModal } from "../ReminderModal";
// src/components/NameListView/index.tsx

import { useCallback, useState, useSyncExternalStore } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../types/ensNames";
import type { DeleteSelection } from "../NameTable/types";

// Hooks
import { useNameTableView } from "../NameTable/useNameTableView";

// Components
import { NameTable } from "../NameTable";

// Services
import {
  bulkAddToHome,
  updateDomainMeta,
} from "../../services/storage/userStore";

// Match the dashboard's Tailwind sm breakpoint.
const wideTableMedia =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(min-width: 640px)")
    : undefined;

function subscribeTableLayout(onChange: () => void) {
  wideTableMedia?.addEventListener("change", onChange);
  return () => wideTableMedia?.removeEventListener("change", onChange);
}

const isCompactTable = () => wideTableMedia?.matches === false;

interface NameListViewProps {
  // 1. 数据源
  records: NameRecord[] | undefined;
  isLoading: boolean;
  loadingLabels?: ReadonlySet<string>;
  ownerLoadingLabels?: ReadonlySet<string>;
  queryFailed?: boolean;
  failedQueries?: {
    nameState?: boolean;
    ownership?: boolean;
    portfolio?: boolean;
    accountResolution?: boolean;
  };
  historyUnavailable?: boolean;
  onRetry?: () => void;

  // 2. 视图状态 Key (必填)
  viewStateKey: string;

  // 3. 功能开关 (明确的配置项)
  showCollectionTags?: boolean; // 是否显示集合标记
  isOwnerColumnReadOnly?: boolean; // 所有者列是否只读
  allowAddToHome?: boolean; // 是否允许添加到首页

  // 4. 回调
  onDelete?: (record: NameRecord) => Promise<void>;
  onBatchDelete?: (selection: DeleteSelection) => void;
}

export const NameListView = ({
  records,
  isLoading,
  loadingLabels,
  ownerLoadingLabels,
  queryFailed = false,
  failedQueries = {},
  historyUnavailable = false,
  onRetry,
  viewStateKey,
  showCollectionTags = true,
  isOwnerColumnReadOnly = false,
  allowAddToHome = false,
  onDelete,
  onBatchDelete,
}: NameListViewProps) => {
  const { t } = useTranslation();
  const failedFields = Object.entries(failedQueries)
    .filter(([, failed]) => failed)
    .map(([field]) => t(`common.query_fields.${field}`));
  const failureMessages = [];
  if (queryFailed) {
    failureMessages.push(
      failedFields.length
        ? t("common.query_failed_details", { fields: failedFields.join(" / ") })
        : t("common.query_failed"),
    );
  }
  if (historyUnavailable) failureMessages.push(t("common.history_unavailable"));

  // 1. 视图状态管理 (传入 viewStateKey)
  const compact = useSyncExternalStore(subscribeTableLayout, isCompactTable);
  const tableView = useNameTableView(records, viewStateKey, !compact);

  // 2. 交易动作管理
  const [reminder, setReminder] = useState<NameRecord | null>(null);

  // 3. 等级更新管理
  const handleLevelChange = useCallback(
    async (record: NameRecord, newLevel: number) => {
      try {
        await updateDomainMeta(record.label, { level: newLevel });
      } catch {
        toast.error(t("storage.save_failed"));
      }
    },
    [t],
  );

  const handleAddToHome = useCallback(
    async (record: NameRecord) => {
      try {
        const { added, skipped } = await bulkAddToHome([record.label]);
        if (skipped) toast(t("home.toast.no_valid"), { icon: "🤔" });
        else if (added)
          toast.success(t("home.toast.add_success", { count: added }));
        else toast(t("home.toast.all_exist"), { icon: "👌" });
      } catch {
        toast.error(t("storage.save_failed"));
      }
    },
    [t],
  );

  return (
    <>
      {(queryFailed || historyUnavailable) && (
        <div
          role="alert"
          className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 ml-auto flex max-w-md items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 shadow-lg"
        >
          <span>{failureMessages.join(" ")}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="shrink-0 font-semibold underline underline-offset-2"
            >
              {t("common.retry")}
            </button>
          )}
        </div>
      )}
      <NameTable
        compact={compact}
        // 数据与加载状态
        records={tableView.processedRecords}
        isLoading={isLoading}
        loadingLabels={loadingLabels}
        ownerLoadingLabels={ownerLoadingLabels}
        // 视图状态
        sortConfig={tableView.sortConfig}
        onSort={tableView.handleSort}
        filterConfig={tableView.filterConfig}
        onFilterChange={tableView.setFilterConfig}
        // 选择状态
        // 统计数据
        totalRecordsCount={records?.length || 0}
        statusCounts={tableView.statusCounts}
        actionCounts={tableView.actionCounts}
        nameCounts={tableView.nameCounts}
        levelCounts={tableView.levelCounts}
        ownerCounts={tableView.ownerCounts}
        ownerStats={tableView.ownerStats}
        // 视图重置
        isViewStateDirty={tableView.isViewStateDirty}
        onResetViewState={tableView.resetViewState}
        // 交易动作
        onReminder={setReminder}
        // 等级更新
        onLevelChange={handleLevelChange}
        // 差异化配置
        showCollectionTags={showCollectionTags}
        isOwnerColumnReadOnly={isOwnerColumnReadOnly}
        onAddToHome={allowAddToHome ? handleAddToHome : undefined}
        onDelete={onDelete}
        onBatchDelete={onBatchDelete}
      />

      <ReminderModal
        record={reminder}
        isOpen={!!reminder}
        onClose={() => setReminder(null)}
      />
    </>
  );
};
