// src/components/NameTable/cells/OwnerCell.tsx

import { copyText } from "../../../utils/copyText";
import { Link } from "react-router-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCopy } from "@fortawesome/free-regular-svg-icons";
import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../../types/ensNames";
import { Tooltip } from "../../ui/Tooltip";
import { truncateAddress } from "../../../utils/format";

interface OwnerCellProps {
  record: NameRecord;
  disableLink?: boolean;
}

export const OwnerCell = ({ record, disableLink }: OwnerCellProps) => {
  const { t } = useTranslation();

  const handleCopy = async (
    e: React.MouseEvent,
    text: string,
    label: string,
  ) => {
    e.preventDefault(); // 防止触发 Link 跳转
    e.stopPropagation();
    await copyText(text, label, t);
  };

  const renderTooltipContent = () => {
    if (!record.owner) return null;

    return (
      <div className="flex flex-col gap-2 min-w-[200px]">
        {/* 所有者地址 */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-[10px] text-gray-400 uppercase tracking-wider font-sans font-semibold">
              {t("table.cell.owner_addr")}
            </span>
            <span className="font-mono font-light text-xs">
              {truncateAddress(record.owner)}
            </span>
          </div>
          <button
            onClick={(e) =>
              handleCopy(e, record.owner!, t("table.cell.owner_addr"))
            }
            className="text-gray-400 hover:text-white transition-colors p-1"
            title={t("table.cell.copy_addr")}
          >
            <FontAwesomeIcon icon={faCopy} />
          </button>
        </div>

        {/* 主名称 (如果有) */}
        {record.ownerPrimaryName && (
          <div className="flex items-center justify-between gap-4 border-t border-white/10 pt-2">
            <div className="flex flex-col">
              <span className="text-[10px] text-gray-400 uppercase tracking-wider font-sans font-semibold">
                {t("table.cell.primary_name")}
              </span>
              <span className="font-sans font-medium text-xs">
                {record.ownerPrimaryName}
              </span>
            </div>
            <button
              onClick={(e) =>
                handleCopy(
                  e,
                  record.ownerPrimaryName!,
                  t("table.cell.primary_name"),
                )
              }
              className="text-gray-400 hover:text-white transition-colors p-1"
              title={t("table.cell.copy_primary")}
            >
              <FontAwesomeIcon icon={faCopy} />
            </button>
          </div>
        )}

        {record.status === "Grace" && (
          <div className="border-t border-white/10 pt-2 text-xs text-gray-400 max-w-[240px]">
            {t("table.cell.grace_owner")}
          </div>
        )}

        {/* 底部提示：点击查看持仓 */}
        {!disableLink && (
          <div className="pt-2 pb-1 border-t border-white/10 text-center">
            <span className="text-[10px] text-white font-sans font-regular flex items-center justify-center gap-1">
              {t("table.cell.view_portfolio")}
            </span>
          </div>
        )}
      </div>
    );
  };

  // The on-chain owner address remains authoritative if its primary name changes.
  const linkTarget = record.owner;
  const displayText = record.ownerPrimaryName || truncateAddress(record.owner);

  return (
    <div className="h-12 flex items-center">
      {record.owner ? (
        <div className="flex items-center gap-1.5 text-sm">
          <Tooltip content={renderTooltipContent()}>
            {/* 条件渲染：如果是 disableLink，则显示纯文本 */}
            {disableLink ? (
              <span className="text-text-main/70 cursor-default">
                {displayText}
              </span>
            ) : (
              <Link
                to={`/account/${linkTarget}`}
                className={`
                              transition-colors duration-200
                              hover:underline decoration-text-main/30 underline-offset-2
                              ${record.ownerPrimaryName ? "text-text-main hover:text-text-main" : "text-text-main/50 hover:text-text-main/70"}
                            `}
              >
                {displayText}
              </Link>
            )}
          </Tooltip>
        </div>
      ) : (
        <span className="text-gray-300 text-xs">—</span>
      )}
    </div>
  );
};
