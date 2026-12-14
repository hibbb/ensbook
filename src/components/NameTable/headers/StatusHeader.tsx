// src/components/NameTable/headers/StatusHeader.tsx

import {
  faCheck,
  faPersonRunning,
  faPersonCane,
  faRotateLeft,
  faRotateRight,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import { ThWrapper } from "./ThWrapper";
import { SortButton } from "./SortButton";
import { FilterDropdown } from "../FilterDropdown";
import {
  STATUS_OPTIONS,
  type SortConfig,
  type SortField,
  type FilterConfig,
} from "../types";
import {
  STATUS_COLOR_BG_HOVER,
  STATUS_COLOR_TEXT,
} from "../../../config/constants";

interface StatusHeaderProps {
  compact?: boolean;
  sortConfig: SortConfig;
  filterConfig: FilterConfig;
  onSort: (field: SortField) => void;
  onFilterChange: (config: FilterConfig) => void;
  statusCounts?: Record<string, number>;
  disabled?: boolean;
}

export const StatusHeader = ({
  compact,
  sortConfig,
  filterConfig,
  onSort,
  onFilterChange,
  statusCounts = {},
  disabled,
}: StatusHeaderProps) => {
  const { t } = useTranslation();
  const totalCount = Object.values(statusCounts).reduce((a, b) => a + b, 0);
  const hasStatusSort =
    !!sortConfig.direction &&
    (sortConfig.field === "registered" || sortConfig.field === "status");
  const sortButtons = (
    <>
      <SortButton
        field="registered"
        currentSort={sortConfig}
        onSort={onSort}
        defaultIcon={faPersonRunning}
        ascIcon={faRotateRight}
        descIcon={faRotateLeft}
        title={t("table.filter.sort_reg_date")}
        disabled={disabled}
        showLabel={compact}
      />
      <SortButton
        field="status"
        currentSort={sortConfig}
        onSort={onSort}
        defaultIcon={faPersonCane}
        ascIcon={faRotateRight}
        descIcon={faRotateLeft}
        title={t("table.filter.sort_expiry_date")}
        disabled={disabled}
        showLabel={compact}
      />
    </>
  );

  return (
    <ThWrapper>
      <div
        className={`flex items-center whitespace-nowrap ${compact ? "gap-1 text-xs" : "gap-2"}`}
      >
        <span>{t("table.header.status")}</span>
        <div
          className={`flex items-center border-l border-gray-300/50 ${compact ? "pl-1" : "gap-1 pl-2"}`}
        >
          {!compact && sortButtons}

          <FilterDropdown
            compact={compact}
            isActive={
              filterConfig.statusList.length > 0 || (!!compact && hasStatusSort)
            }
            title={t(
              compact
                ? "table.filter.status_options"
                : "table.filter.filter_status",
            )}
            menuWidth={compact ? "w-56" : undefined}
            disabled={disabled}
          >
            {compact && (
              <div className="border-b border-table-border pb-1 text-sm">
                {sortButtons}
              </div>
            )}
            <button
              type="button"
              aria-pressed={filterConfig.statusList.length === 0}
              className={`w-full text-left px-4 py-2 text-sm cursor-pointer hover:bg-gray-200 flex justify-between items-center transition-colors ${
                filterConfig.statusList.length === 0
                  ? "text-link"
                  : "text-gray-500"
              }`}
              onClick={() =>
                onFilterChange({ ...filterConfig, statusList: [] })
              }
            >
              <span>{t("table.filter.all_show")}</span>
              <span className="flex items-center gap-2">
                <span className="text-xs text-gray-400 font-normal">
                  ({totalCount})
                </span>
                {filterConfig.statusList.length === 0 && (
                  <FontAwesomeIcon icon={faCheck} />
                )}
              </span>
            </button>

            {STATUS_OPTIONS.map((s) => {
              const count = statusCounts[s] || 0;
              const isSelected = filterConfig.statusList.includes(s);

              if (s === "Unknown" && count === 0 && !isSelected) {
                return null;
              }

              const isDisabled = count === 0 && !isSelected;

              return (
                <button
                  key={s}
                  type="button"
                  aria-pressed={isSelected}
                  disabled={isDisabled}
                  className={`
                    w-full text-left px-4 py-2 text-sm flex justify-between items-center transition-colors
                    ${STATUS_COLOR_TEXT[s]}
                    ${
                      isDisabled
                        ? "opacity-40 cursor-not-allowed bg-gray-50"
                        : `cursor-pointer ${STATUS_COLOR_BG_HOVER[s]}`
                    }
                  `}
                  onClick={(e) => {
                    e.stopPropagation();
                    const newList = isSelected
                      ? filterConfig.statusList.filter((i) => i !== s)
                      : [...filterConfig.statusList, s];
                    onFilterChange({
                      ...filterConfig,
                      statusList: newList,
                    });
                  }}
                >
                  <span>{t(`status.${s.toLowerCase()}`)}</span>
                  <span className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 font-sans font-regular">
                      ({count})
                    </span>
                    {isSelected && (
                      <FontAwesomeIcon icon={faCheck} className="text-link" />
                    )}
                  </span>
                </button>
              );
            })}
          </FilterDropdown>
        </div>
      </div>
    </ThWrapper>
  );
};
