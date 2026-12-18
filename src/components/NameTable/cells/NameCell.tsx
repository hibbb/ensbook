// src/components/NameTable/cells/NameCell.tsx

import { useMemo, type MouseEventHandler } from "react";
import { useTranslation } from "react-i18next";

import type { NameRecord } from "../../../types/ensNames";
import { MemoEditor } from "../../MemoEditor";
import { Tooltip } from "../../ui/Tooltip";
import {
  getCollectionTag,
  type CollectionTag,
} from "../../../utils/collectionMatcher";

import { FULL_LABEL_MAX_LENGTH } from "../hooks/useTableColumns";

interface NameCellProps {
  record: NameRecord;
  compact?: boolean;
  showCollectionTags?: boolean;
  onOpenDashboard: MouseEventHandler<HTMLButtonElement>;
}

const COLLECTION_BADGES: Record<
  CollectionTag,
  {
    label: string;
    className: string;
    tooltipKey: string;
  }
> = {
  bip39: {
    label: "B",
    className: "bg-amber-500 text-amber-50",
    tooltipKey: "table.cell.collection_bip39",
  },
  "999": {
    label: "9",
    className: "bg-blue-500 text-blue-50",
    tooltipKey: "table.cell.collection_999",
  },
};

export const NameCell = ({
  record,
  compact,
  showCollectionTags = true,
  onOpenDashboard,
}: NameCellProps) => {
  const { t } = useTranslation();
  const isV2 = record.protocol === "v2";
  const fullName = `${record.label}.eth`;
  const showFullName = record.length <= FULL_LABEL_MAX_LENGTH;

  return (
    <div
      data-name-cell=""
      className={`flex h-12 w-max items-center whitespace-nowrap ${showFullName ? "" : "max-w-full"} ${compact ? "gap-1" : "gap-2"}`}
    >
      <Tooltip
        content={
          <div className="space-y-1 text-center">
            <bdi className="block font-medium [overflow-wrap:anywhere]">
              {fullName}
            </bdi>
            <div className="text-gray-300">
              {t("table.cell.view_name_details")}
            </div>
          </div>
        }
      >
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={t("dashboard.title", { name: fullName })}
          onClick={onOpenDashboard}
          className={`group/name flex min-w-0 items-baseline gap-0.5 rounded text-left focus-visible:outline-link ${compact ? "py-3" : ""}`}
        >
          <span
            className={`font-sans text-base font-medium tracking-tight text-text-main transition-colors group-hover/name:text-link-hover ${showFullName ? "shrink-0" : "truncate"}`}
          >
            {showFullName ? (
              record.label
            ) : (
              <span data-long-label="">{record.label}</span>
            )}
          </span>
          <span className="shrink-0 font-sans text-sm font-normal text-gray-400">
            .eth
          </span>
          {isV2 && (
            <sup
              className="text-[9px] font-semibold text-link"
              aria-hidden="true"
            >
              v2
            </sup>
          )}
        </button>
      </Tooltip>
      {showCollectionTags && <CollectionBadges label={record.label} />}
      <MemoEditor label={record.label} memo={record.memo || ""} />
    </div>
  );
};

export function CollectionBadges({
  label,
  inDashboard = false,
}: {
  label: string;
  inDashboard?: boolean;
}) {
  const { t } = useTranslation();
  const tags = useMemo(() => getCollectionTag(label), [label]);
  if (tags.length === 0) return null;
  return (
    <div className="flex items-center gap-1.5">
      {tags.map((tag) => {
        const badge = COLLECTION_BADGES[tag];
        const description = t(badge.tooltipKey);
        const className = `inline-flex h-4 w-4 items-center justify-center rounded-full font-mono text-[10px] font-semibold ${badge.className}`;
        return inDashboard ? (
          <span key={tag} title={description} className={className}>
            <span aria-hidden="true">{badge.label}</span>
            <span className="sr-only">{description}</span>
          </span>
        ) : (
          <Tooltip key={tag} content={description}>
            <button
              type="button"
              aria-label={description}
              className={`${className} cursor-help`}
            >
              {badge.label}
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}
