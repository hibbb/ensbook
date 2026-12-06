// src/components/NameTable/cells/NameCell.tsx

import { useMemo } from "react";
import { useTranslation } from "react-i18next";

import type { NameRecord } from "../../../types/ensNames";
import { MemoEditor } from "../../MemoEditor";
import { Tooltip } from "../../ui/Tooltip";
import { NameCopyTooltip } from "./NameCopyTooltip";
import {
  getCollectionTag,
  type CollectionTag,
} from "../../../utils/collectionMatcher";

interface NameCellProps {
  record: NameRecord;
  showCollectionTags?: boolean;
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
  showCollectionTags = true,
}: NameCellProps) => {
  const { t } = useTranslation();
  const isV2 = record.protocol === "v2";
  const fullName = `${record.label}.eth`;

  // 计算标签
  const tags = useMemo(() => {
    if (!showCollectionTags) return []; // 如果不显示，直接返回空数组，节省计算
    return getCollectionTag(record.label);
  }, [record.label, showCollectionTags]);

  return (
    <div className="h-12 flex items-center">
      <div className="flex items-center gap-2 whitespace-nowrap">
        <NameCopyTooltip name={fullName}>
          <button
            type="button"
            aria-label={isV2 ? `${fullName} · V2` : fullName}
            className="flex items-center gap-0.5 cursor-default text-left"
          >
            <span className="text-base font-sans font-medium tracking-tight text-text-main transition-colors truncate max-w-[120px] sm:max-w-[200px]">
              {record.label}
            </span>
            <span className="text-sm font-sans font-normal text-gray-400">
              .eth
            </span>
            {isV2 && (
              <sup
                className="text-link text-[9px] font-semibold"
                aria-hidden="true"
              >
                v2
              </sup>
            )}
          </button>
        </NameCopyTooltip>

        {tags.length > 0 && (
          <div className="flex items-center gap-1.5">
            {tags.map((tag) => {
              const badge = COLLECTION_BADGES[tag];
              const tooltip = t(badge.tooltipKey);
              return (
                <Tooltip key={tag} content={tooltip}>
                  <button
                    type="button"
                    aria-label={tooltip}
                    className={`inline-flex h-4 w-4 items-center justify-center rounded-full font-mono text-[10px] font-semibold cursor-help ${badge.className}`}
                  >
                    {badge.label}
                  </button>
                </Tooltip>
              );
            })}
          </div>
        )}

        <MemoEditor label={record.label} memo={record.memo || ""} />
      </div>
    </div>
  );
};
