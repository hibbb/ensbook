import type { Columns } from "./hooks/useTableColumns";
// src/components/NameTable/TableRow.tsx

import {
  useRef,
  useEffect,
  useState,
  type MouseEventHandler,
  type RefObject,
} from "react";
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

interface TableRowProps {
  columns: Columns;
  compact: boolean;
  record: NameRecord;
  onOpenDashboard: MouseEventHandler<HTMLButtonElement>;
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

function DesktopMarketCell({
  rowRef,
  record,
  isLoading,
}: {
  rowRef: RefObject<HTMLTableRowElement>;
  record: NameRecord;
  isLoading: boolean;
}) {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const row = rowRef.current;
    if (!row || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { rootMargin: "200px" },
    );
    observer.observe(row);
    return () => observer.disconnect();
  }, [rowRef]);

  const {
    data,
    isLoading: isMarketLoading,
    isPreviousAsset,
  } = useMarketData(record, isVisible, true);

  return (
    <td>
      <MarketCell
        data={data}
        isLoading={isVisible && (isLoading || isMarketLoading)}
        isPreviousAsset={isPreviousAsset}
        status={record.status}
      />
    </td>
  );
}

export const TableRow = ({
  columns,
  compact,
  record,
  onOpenDashboard,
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
  const rowRef = useRef<HTMLTableRowElement>(null);

  return (
    <tr
      ref={rowRef}
      aria-busy={isLoading}
      className="group transition-colors duration-150 last:border-0 bg-table-row hover:bg-cyan-50"
    >
      <td className="text-center">
        <IndexCell
          index={index}
          level={record.level || 0}
          onLevelChange={
            onLevelChange && ((newLevel) => onLevelChange(record, newLevel))
          }
        />
      </td>

      <td>
        <NameCell
          record={record}
          compact={compact}
          showCollectionTags={showCollectionTags}
          onOpenDashboard={onOpenDashboard}
        />
      </td>

      <td>
        {isLoading ? (
          loadingCell
        ) : (
          <StatusCell compact={compact} record={record} now={now} />
        )}
      </td>

      {columns.owner && (
        <td>
          {isLoading ||
          (isOwnerLoading && !record.previousOwnership && !record.owner) ? (
            loadingCell
          ) : (
            <OwnerCell record={record} disableLink={isOwnerColumnReadOnly} />
          )}
        </td>
      )}
      {columns.market && (
        <DesktopMarketCell
          rowRef={rowRef}
          record={record}
          isLoading={isLoading}
        />
      )}
      {columns.action && (
        <td className="text-left">
          {isLoading ? (
            loadingCell
          ) : (
            <ActionCell record={record} onReminder={onReminder} />
          )}
        </td>
      )}
      {columns.info && (
        <td className="text-center">
          <LookupsCell record={record} />
        </td>
      )}

      <td className="text-center">
        <ControlCell
          compact={compact}
          record={record}
          onDelete={onDelete}
          onAddToHome={onAddToHome}
        />
      </td>
    </tr>
  );
};
