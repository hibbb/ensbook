import { ReminderModal } from "../ReminderModal";
// src/components/NameListView/index.tsx

import { useCallback, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../types/ensNames";
import type { DeleteCriteria } from "../NameTable/types";

// Hooks
import { useNameTableView } from "../NameTable/useNameTableView";
import { useOptimisticLevelUpdate } from "../../hooks/useOptimisticLevelUpdate";

// Components
import { NameTable } from "../NameTable";

// Services
import { addToHome, getHomeLabels } from "../../services/storage/userStore";

interface NameListViewProps {
  // 1. 数据源
  records: NameRecord[] | undefined;
  isLoading: boolean;
  loadingLabels?: ReadonlySet<string>;
  ownerLoadingLabels?: ReadonlySet<string>;
  queryFailed?: boolean;
  onRetry?: () => void;

  // 2. 视图状态 Key (必填)
  viewStateKey: string;

  // 3. 功能开关 (明确的配置项)
  showCollectionTags?: boolean; // 是否显示集合标记
  isOwnerColumnReadOnly?: boolean; // 所有者列是否只读
  allowAddToHome?: boolean; // 是否允许添加到首页

  // 4. 回调
  onDelete?: (record: NameRecord) => void;
  onBatchDelete?: (criteria: DeleteCriteria) => void;
}

export const NameListView = ({
  records,
  isLoading,
  loadingLabels,
  ownerLoadingLabels,
  queryFailed = false,
  onRetry,
  viewStateKey,
  showCollectionTags = true,
  isOwnerColumnReadOnly = false,
  allowAddToHome = false,
  onDelete,
  onBatchDelete,
}: NameListViewProps) => {
  const { t } = useTranslation();

  // 1. 视图状态管理 (传入 viewStateKey)
  const tableView = useNameTableView(records, viewStateKey);

  // 2. 交易动作管理
  const [reminder, setReminder] = useState<NameRecord | null>(null);

  // 3. 等级更新管理
  const updateLevel = useOptimisticLevelUpdate();
  const handleLevelChange = useCallback(
    (record: NameRecord, newLevel: number) => {
      updateLevel(record, newLevel);
    },
    [updateLevel],
  );

  // 4. 通用处理：添加到首页
  const handleAddToHome = useCallback(
    (record: NameRecord) => {
      const currentList = getHomeLabels();
      const exists = currentList.includes(record.label);
      addToHome(record.label);
      if (exists) {
        toast(t("home.toast.all_exist"), { icon: "👌" });
      } else {
        toast.success(t("home.toast.add_success", { count: 1 }));
      }
    },
    [t],
  );

  return (
    <>
      {queryFailed && (
        <div
          role="alert"
          className="mb-4 flex items-center gap-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800"
        >
          <span>{t("common.query_failed")}</span>
          {onRetry && (
            <button type="button" onClick={onRetry} className="text-link">
              {t("common.retry")}
            </button>
          )}
        </div>
      )}
      <NameTable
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
