// src/components/NameTable/TableRow.tsx

import { useRef, useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../types/ensNames";

import { IndexCell } from "./cells/IndexCell";
import { NameCell } from "./cells/NameCell";
import { StatusCell } from "./cells/StatusCell";
import { OwnerCell } from "./cells/OwnerCell";
import { MarketCell } from "./cells/MarketCell";
import { ActionCell } from "./cells/ActionCell";
import { LookupsCell } from "./cells/LookupsCell";
import { ControlCell } from "./cells/ControlCell";

import { useMarketData } from "../../hooks/useMarketData";
import { NameDashboard } from "./NameDashboard";

interface TableRowProps {
  record: NameRecord;
  expanded: boolean;
  onToggleDashboard: () => void;
  isLoading?: boolean;
  isOwnerLoading?: boolean;
  index: number;
  now: number;
  onDelete?: (record: NameRecord) => void;
  onAddToHome?: (record: NameRecord) => void;
  onReminder?: (record: NameRecord) => void;
  onLevelChange?: (record: NameRecord, newLevel: number) => void;
  isOwnerColumnReadOnly?: boolean;
  showCollectionTags?: boolean;
}

export const TableRow = ({
  record,
  expanded,
  onToggleDashboard,
  isLoading = false,
  isOwnerLoading = false,
  index,
  now,
  onDelete,
  onAddToHome,
  onReminder,
  onLevelChange,
  isOwnerColumnReadOnly,
  showCollectionTags,
}: TableRowProps) => {
  const { t } = useTranslation();
  const dashboardId = useId();
  const loadingCell = (
    <div
      className="h-12 flex items-center"
      role="status"
      aria-label={t("common.loading")}
    >
      <span
        className="h-6 w-16 rounded-lg bg-gray-100 animate-pulse"
        aria-hidden="true"
      />
    </div>
  );
  // 🚀 懒加载逻辑：Intersection Observer
  const rowRef = useRef<HTMLTableRowElement>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsVisible(entry.isIntersecting);
      },
      { rootMargin: "200px" }, // 提前 200px 触发加载，体验更平滑
    );

    if (rowRef.current) {
      observer.observe(rowRef.current);
    }

    return () => observer.disconnect();
  }, []);

  // 🚀 将市场数据的获取下放到每一行
  const { data: marketData, isLoading: isMarketLoading } = useMarketData(
    record,
    isVisible || expanded,
  );

  const row = (
    <tr
      ref={rowRef}
      aria-busy={isLoading}
      className={`group transition-colors duration-150 last:border-0 hover:bg-cyan-50 ${expanded ? "bg-cyan-50" : "bg-table-row"}`}
    >
      <td className="w-14 text-center">
        <IndexCell
          index={index}
          level={record.level || 0}
          onLevelChange={(newLevel) => onLevelChange?.(record, newLevel)}
        />
      </td>

      <td>
        <NameCell
          record={record}
          showCollectionTags={showCollectionTags}
          dashboardId={expanded ? dashboardId : undefined}
          onToggleDashboard={onToggleDashboard}
        />
      </td>

      <td>
        {isLoading ? loadingCell : <StatusCell record={record} now={now} />}
      </td>

      <td>
        {isLoading || isOwnerLoading ? (
          loadingCell
        ) : (
          <OwnerCell record={record} disableLink={isOwnerColumnReadOnly} />
        )}
      </td>

      <td>
        {isLoading || isOwnerLoading ? (
          loadingCell
        ) : (
          <MarketCell
            data={marketData || undefined}
            isLoading={isMarketLoading && isVisible} // 只有可见时才显示 loading 动画
            status={record.status}
          />
        )}
      </td>

      <td className="text-left">
        {isLoading ? (
          loadingCell
        ) : (
          <ActionCell record={record} onReminder={onReminder} />
        )}
      </td>

      <td className="text-center">
        <LookupsCell record={record} />
      </td>

      <td className="text-center">
        <ControlCell
          record={record}
          onDelete={onDelete}
          onAddToHome={onAddToHome}
        />
      </td>
    </tr>
  );

  return (
    <>
      {row}
      {expanded && (
        <NameDashboard
          id={dashboardId}
          record={record}
          now={now}
          isLoading={isLoading}
          isOwnerLoading={isOwnerLoading}
          market={marketData}
        />
      )}
    </>
  );
};
