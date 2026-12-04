// src/components/NameTable/headers/ActionHeader.tsx

import { ThWrapper } from "./ThWrapper";
import { FilterDropdown } from "../FilterDropdown";
import type { FilterConfig } from "../types";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCheck } from "@fortawesome/free-solid-svg-icons";
import { useTranslation } from "react-i18next";

interface ActionHeaderProps {
  filterConfig: FilterConfig;
  onFilterChange: (config: FilterConfig) => void;
  actionCounts?: { all: number; register: number; renew: number };
  disabled?: boolean;
}

export const ActionHeader = ({
  filterConfig,
  onFilterChange,
  actionCounts = { all: 0, register: 0, renew: 0 },
  disabled,
}: ActionHeaderProps) => {
  const { t } = useTranslation();

  return (
    <ThWrapper>
      <div className="flex items-center gap-2 whitespace-nowrap">
        <div className="flex items-center gap-2">
          <span>{t("table.header.action")}</span>
          <FilterDropdown
            isActive={filterConfig.actionType !== "all"}
            menuWidth="w-40 right-0"
            title={t("table.filter.filter_action")}
            disabled={disabled}
          >
            {(["all", "register", "renew"] as const).map((type) => {
              const count = actionCounts[type];
              const isSelected = filterConfig.actionType === type;
              const isDisabled = type !== "all" && count === 0;

              let label = "";
              if (type === "all") label = t("table.filter.all_show");
              else if (type === "register")
                label = t("table.filter.registerable");
              else label = t("table.filter.renewable");

              return (
                <div
                  key={type}
                  className={`
                    px-4 py-2 text-sm flex justify-between items-center transition-colors
                    ${
                      isDisabled
                        ? "opacity-50 cursor-not-allowed text-gray-400 bg-gray-50"
                        : "cursor-pointer hover:bg-gray-200"
                    }
                    ${isSelected ? "text-link" : "text-gray-500"}
                  `}
                  onClick={() => {
                    if (isDisabled) return;

                    // 实现 Toggle 逻辑
                    // 如果当前点击的正是已选中的类型，且不是 "all"，则重置为 "all"
                    // 否则切换到点击的类型
                    const newType = isSelected && type !== "all" ? "all" : type;

                    onFilterChange({ ...filterConfig, actionType: newType });
                  }}
                >
                  <span>{label}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400 font-sans font-regular">
                      ({count})
                    </span>
                    {isSelected && (
                      <FontAwesomeIcon icon={faCheck} className="text-link" />
                    )}
                  </div>
                </div>
              );
            })}
          </FilterDropdown>
        </div>
      </div>
    </ThWrapper>
  );
};
