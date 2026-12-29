import type { Columns } from "./hooks/useTableColumns";
// src/components/NameTable/TableHeader.tsx

import type { SortField, SortConfig, FilterConfig } from "./types";
import { ThWrapper } from "./headers/ThWrapper";
import { IndexHeader } from "./headers/IndexHeader";
import { NameHeader } from "./headers/NameHeader";
import { StatusHeader } from "./headers/StatusHeader";
import { OwnerHeader } from "./headers/OwnerHeader";
import { ActionHeader } from "./headers/ActionHeader";
import { ControlHeader } from "./headers/ControlHeader";

import type { DeleteSelection } from "./types";
import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../types/ensNames";

interface TableHeaderProps {
  columns: Columns;
  compact: boolean;
  sortConfig: SortConfig;
  onSort: (field: SortField) => void;
  filterConfig: FilterConfig;
  onFilterChange: (config: FilterConfig) => void;
  onBatchDelete?: (selection: DeleteSelection) => void;
  onAddToHome?: (record: NameRecord) => void;
  hasRecords?: boolean;
  records: NameRecord[];
  totalCount?: number;
  filteredCount?: number;
  statusCounts?: Record<string, number>;
  actionCounts?: { all: number; register: number; renew: number };
  nameCounts?: {
    lengthCounts: Record<number, number>;
    availableLengths: number[];
    protocolCounts: Record<FilterConfig["protocolType"], number>;
    memosCount?: number;
    memoTotal?: number;
  };
  levelCounts?: Record<number, number>;
  ownerCounts?: {
    count: number;
    label: string;
    address: string;
  }[];
  ownerStats?: { total: number; displayed: number };
  isOwnerColumnReadOnly?: boolean;
}

export const TableHeader = ({
  columns,
  compact,
  sortConfig,
  onSort,
  filterConfig,
  onFilterChange,
  onBatchDelete,
  onAddToHome,
  records,
  totalCount = 0,
  statusCounts = {},
  actionCounts = { all: 0, register: 0, renew: 0 },
  nameCounts = {
    lengthCounts: {},
    availableLengths: [],
    protocolCounts: { all: 0, v1: 0, v2: 0, unknown: 0 },
    memosCount: 0,
    memoTotal: 0,
  },
  levelCounts = {},
  ownerCounts = [],
  ownerStats = { total: 0, displayed: 0 },
  isOwnerColumnReadOnly,
}: TableHeaderProps) => {
  const isControlsDisabled = totalCount <= 1;
  const { t } = useTranslation();

  return (
    <thead className="sticky top-0 z-20 bg-table-header backdrop-blur-sm transition-colors duration-300">
      <tr className="text-left">
        <th className="text-center rounded-tl-xl">
          <IndexHeader
            compact={compact}
            filterConfig={filterConfig}
            onFilterChange={onFilterChange}
            levelCounts={levelCounts}
            disabled={isControlsDisabled}
          />
        </th>

        <th>
          <NameHeader
            compact={compact}
            sortConfig={sortConfig}
            onSort={onSort}
            filterConfig={filterConfig}
            onFilterChange={onFilterChange}
            nameCounts={nameCounts}
            disabled={isControlsDisabled}
          />
        </th>

        <th>
          <StatusHeader
            compact={compact}
            sortConfig={sortConfig}
            filterConfig={filterConfig}
            onSort={onSort}
            onFilterChange={onFilterChange}
            statusCounts={statusCounts}
            disabled={isControlsDisabled}
          />
        </th>

        {columns.owner && (
          <th>
            <OwnerHeader
              sortConfig={sortConfig}
              filterConfig={filterConfig}
              onSort={onSort}
              onFilterChange={onFilterChange}
              ownerCounts={ownerCounts}
              ownerStats={ownerStats}
              disabled={isControlsDisabled || isOwnerColumnReadOnly}
            />
          </th>
        )}
        {columns.market && (
          <th>
            <ThWrapper>{t("table.header.market")}</ThWrapper>
          </th>
        )}
        {columns.action && (
          <th>
            <ActionHeader
              filterConfig={filterConfig}
              onFilterChange={onFilterChange}
              actionCounts={actionCounts}
              disabled={isControlsDisabled}
            />
          </th>
        )}
        {columns.info && (
          <th>
            <ThWrapper>{t("table.header.info")}</ThWrapper>
          </th>
        )}

        <th className="text-center relative rounded-tr-xl">
          <ControlHeader
            compact={compact}
            ownerList={filterConfig.ownerList}
            onBatchDelete={onBatchDelete}
            onAddToHome={!!onAddToHome}
            records={records}
          />
        </th>
      </tr>
    </thead>
  );
};
