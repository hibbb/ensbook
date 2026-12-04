import { ensAppUrl } from "../../../utils/ens";
// src/components/NameTable/cells/NameCell.tsx

import { useMemo } from "react";
import toast from "react-hot-toast";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCopy } from "@fortawesome/free-regular-svg-icons";
import { useTranslation } from "react-i18next";

import type { NameRecord } from "../../../types/ensNames";
import { MemoEditor } from "../../MemoEditor";
import { Tooltip } from "../../ui/Tooltip";
import {
  getCollectionTag,
  type CollectionTag,
} from "../../../utils/collectionMatcher";

interface NameCellProps {
  record: NameRecord;
  showCollectionTags?: boolean;
}

// 🎨 定义样式映射，方便维护
const TAG_STYLES: Record<CollectionTag, string> = {
  bip39: "bg-amber-500 text-amber-50",
  "999": "bg-blue-500 text-blue-50", // 建议使用蓝色区分
};

export const NameCell = ({
  record,
  showCollectionTags = true,
}: NameCellProps) => {
  const { t } = useTranslation();

  // 计算标签
  const tags = useMemo(() => {
    if (!showCollectionTags) return []; // 如果不显示，直接返回空数组，节省计算
    return getCollectionTag(record.label);
  }, [record.label, showCollectionTags]);

  const handleCopy = (e: React.MouseEvent, text: string, label: string) => {
    e.preventDefault();
    e.stopPropagation();
    navigator.clipboard.writeText(text);
    toast.success(t("common.copy_success", { label }));
  };

  const renderNameTooltip = () => {
    const fullName = `${record.label}.eth`;

    return (
      <div className="flex flex-col gap-2 min-w-[200px]">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-[10px] text-gray-400 uppercase tracking-wider font-sans font-medium">
              {t("table.cell.label")}
            </span>
            <span className="font-sans font-medium text-xs text-white">
              {record.label}
            </span>
          </div>
          <button
            onClick={(e) => handleCopy(e, record.label, t("table.cell.label"))}
            className="text-gray-400 hover:text-white transition-colors p-1"
            title={t("table.cell.copy_label")}
          >
            <FontAwesomeIcon icon={faCopy} />
          </button>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-2">
          <div className="flex flex-col">
            <span className="text-[10px] text-gray-400 uppercase tracking-wider font-sans font-medium">
              {t("table.cell.name")}
            </span>
            <span className="font-sans font-medium text-xs text-white">
              {fullName}
            </span>
          </div>
          <button
            onClick={(e) => handleCopy(e, fullName, t("table.cell.name"))}
            className="text-gray-400 hover:text-white transition-colors p-1"
            title={t("table.cell.copy_name")}
          >
            <FontAwesomeIcon icon={faCopy} />
          </button>
        </div>

        <div className="pt-2 pb-1 mt-1 border-t border-white/10 text-center">
          <span className="text-[10px] text-white font-sans font-regular flex items-center justify-center gap-1">
            {t("table.cell.ens_app_link")}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="h-12 flex items-center">
      <div className="flex items-center gap-2 whitespace-nowrap">
        <Tooltip content={renderNameTooltip()}>
          <a
            href={ensAppUrl(record.label)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-0.5 group"
          >
            {record.wrapped && (
              <span className="text-sm font-sans font-regular text-link">
                {"["}
              </span>
            )}
            <span className="text-base font-sans font-medium tracking-tight text-text-main transition-colors truncate max-w-[120px] sm:max-w-[200px]">
              {record.label}
            </span>
            <span className="text-sm font-sans font-regular text-gray-400">
              .eth
            </span>
            {record.protocol === "v2" && (
              <sup className="text-link text-[9px]">v2</sup>
            )}
            {record.wrapped && (
              <span className="text-sm font-sans font-regular text-link">
                {"]"}
              </span>
            )}
          </a>
        </Tooltip>

        {/* 渲染标签 */}
        {tags.map((tag) => (
          <Tooltip
            key={tag}
            content={tag === "999" ? "999 Club (000-999)" : "BIP39 Wordlist"}
          >
            <span
              className={`
                        text-[8px] px-1.5 py-0.5 rounded-full
                        font-mono font-semibold cursor-default
                        ${TAG_STYLES[tag]}
                      `}
            >
              {tag.toUpperCase()}
            </span>
          </Tooltip>
        ))}

        <MemoEditor label={record.label} />
      </div>
    </div>
  );
};
