// src/components/NameTable/cells/StatusCell.tsx

import { useTranslation } from "react-i18next";
import { STATUS_COLOR_BG, STATUS_COLOR_TEXT } from "../../../config/constants";
import type { NameRecord } from "../../../types/ensNames";
import { stageEnd, timeline } from "../timeline";
import { Tooltip } from "../../ui/Tooltip";
import { formatDate, formatPremiumUsd } from "../../../utils/format";
import { estimatePremiumUsd } from "../../../utils/ens";

const formatRemainingTime = (seconds: number) => {
  if (seconds <= 0) return "Over";
  const days = Math.floor(seconds / 86400);
  if (days > 365) return `${(days / 365).toFixed(1)}Y`;
  if (days > 0) return `${days}D`;
  const hours = Math.floor(seconds / 3600);
  return `${hours}H`;
};

interface StatusCellProps {
  record: NameRecord;
  now: number;
  compact?: boolean;
}

export const StatusCell = ({ record, now, compact }: StatusCellProps) => {
  const { t } = useTranslation();
  const bgClass = STATUS_COLOR_BG[record.status] || "bg-gray-50";
  const textClass = STATUS_COLOR_TEXT[record.status] || "text-text-main";
  const statusClass = `${bgClass} ${textClass} border-table-border`;
  const premiumUsd =
    record.status === "Premium"
      ? estimatePremiumUsd(record.releaseTime, now)
      : null;

  const getTooltipContent = () => {
    if (record.status === "Unknown") {
      return (
        <div className="px-2 py-1 text-xs text-gray-300">
          {t("table.cell.unknown_status")}
        </div>
      );
    }

    return (
      <div className="flex flex-col px-1 py-1 gap-1 min-w-[220px]">
        {record.stale && (
          <div className="text-amber-300">{t("common.query_failed")}</div>
        )}
        {timeline(record, now).map((point) => (
          <div
            key={point.key}
            className={`flex py-0.5 justify-between items-center gap-4 text-xs ${
              point.key === "current_time"
                ? "text-white font-sans font-semibold border-l-2 border-link pl-2 -ml-2.5"
                : "text-gray-300 font-sans font-medium"
            }`}
          >
            <span>{t(`table.cell.${point.key}`)}</span>
            <span className="tracking-tight opacity-90 font-mono font-light">
              {formatDate(point.time)}
            </span>
          </div>
        ))}
        {record.status === "Premium" && (
          <div className="border-t border-white/10 mt-1 pt-2 text-xs text-gray-400 max-w-[280px]">
            <div className="flex justify-between items-center gap-4 mb-1">
              <span>{t("table.cell.premium_amount")}</span>
              <span className="font-mono whitespace-nowrap text-gray-300">
                {formatPremiumUsd(premiumUsd)}
              </span>
            </div>
            {t("table.cell.premium_estimate")}
          </div>
        )}
      </div>
    );
  };

  const renderContent = () => {
    if (record.status === "Unknown") return <span>{t("common.unknown")}</span>;

    const end = stageEnd(record);
    const remaining = end && now ? formatRemainingTime(end - now) : null;
    if (record.status === "Premium") {
      return (
        <div
          className={`flex items-center gap-1 font-sans ${compact ? "flex-wrap" : ""}`}
        >
          <div className="flex items-center gap-1 text-[11px]">
            <span className="font-mono">
              {formatPremiumUsd(premiumUsd, true)}
            </span>
          </div>
          {premiumUsd !== null && remaining && (
            <>
              <span className="opacity-50 text-[10px]">|</span>
              <span className="font-mono font-light text-[10px] opacity-90">
                {remaining}
              </span>
            </>
          )}
        </div>
      );
    }

    return (
      <>
        <span>{t(`status.${record.status.toLowerCase()}`)}</span>
        {remaining && (
          <span className="leading-none ml-1.5 font-mono opacity-80 border-l border-current pl-1.5 text-[10px]">
            {remaining}
          </span>
        )}
      </>
    );
  };

  return (
    <div className="h-12 flex flex-col justify-center items-start">
      <Tooltip content={getTooltipContent()}>
        <div
          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs uppercase cursor-default transition-opacity hover:opacity-90 ${compact ? "max-w-full flex-wrap" : "tracking-wide"} ${statusClass}`}
        >
          {renderContent()}
        </div>
      </Tooltip>
    </div>
  );
};
