// src/components/NameTable/cells/ControlCell.tsx

import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faXmark, faPlus } from "@fortawesome/free-solid-svg-icons";
import { useTranslation } from "react-i18next";
import { Tooltip } from "../../ui/Tooltip";
import type { NameRecord } from "../../../types/ensNames";

interface ControlCellProps {
  compact?: boolean;
  record: NameRecord;
  onDelete?: (record: NameRecord) => void;
  inDashboard?: boolean;
  onAddToHome?: (record: NameRecord) => void;
}

export const ControlCell = ({
  compact,
  record,
  onDelete,
  onAddToHome,
  inDashboard = false,
}: ControlCellProps) => {
  const { t } = useTranslation();

  const action = onDelete ?? onAddToHome;
  if (!action) {
    return (
      <div className="flex h-12 items-center justify-center">
        <span className="text-xs text-gray-200">—</span>
      </div>
    );
  }
  const label = t(
    onDelete ? "table.cell.delete_item" : "table.cell.add_to_home",
    { label: record.label },
  );
  const color = onDelete
    ? "text-red-300 hover:text-red-500"
    : "text-link hover:text-link-hover";
  const button = (
    <button
      type="button"
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        action(record);
      }}
      className={`inline-flex items-center gap-1 text-xs transition-all duration-200 active:scale-95 ${compact ? "h-11 w-full justify-center" : ""} ${color}`}
    >
      <FontAwesomeIcon icon={onDelete ? faXmark : faPlus} size="sm" />
      {inDashboard && label}
    </button>
  );
  return inDashboard ? (
    button
  ) : (
    <div className="flex h-12 items-center justify-center">
      <Tooltip content={label}>{button}</Tooltip>
    </div>
  );
};
