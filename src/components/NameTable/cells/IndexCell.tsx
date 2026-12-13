// src/components/NameTable/cells/IndexCell.tsx

import { useTranslation } from "react-i18next";
import { Tooltip } from "../../ui/Tooltip";

interface IndexCellProps {
  index: number;
  level?: number;
  onLevelChange?: (newLevel: number) => void;
}

const LEVEL_STYLES: Record<number, string> = {
  0: "text-gray-400 hover:bg-gray-100 hover:text-gray-600",
  1: "bg-cyan-100 text-cyan-600 border border-cyan-200 shadow-sm",
  2: "bg-yellow-100 text-yellow-700 border border-yellow-200 shadow-sm",
  3: "bg-red-100 text-red-600 border border-red-200 shadow-sm",
};

export function LevelMarker({
  index,
  level = 0,
  onLevelChange,
  inDashboard = false,
}: IndexCellProps & { inDashboard?: boolean }) {
  const { t } = useTranslation();
  const currentLevel = Object.hasOwn(LEVEL_STYLES, level) ? level : 0;
  const hint = t("table.cell.index_tooltip");
  const marker = (
    <button
      type="button"
      disabled={!onLevelChange}
      title={inDashboard ? hint : undefined}
      aria-label={`${t(`table.filter.level_options.${currentLevel}`)}. ${hint}`}
      onClick={(event) => {
        event.stopPropagation();
        onLevelChange?.((currentLevel + 1) % 4);
      }}
      className={`flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-sans select-none transition-all duration-100 enabled:hover:scale-110 enabled:active:scale-90 ${LEVEL_STYLES[currentLevel]}`}
    >
      {index + 1}
    </button>
  );
  return inDashboard ? marker : <Tooltip content={hint}>{marker}</Tooltip>;
}

export const IndexCell = (props: IndexCellProps) => (
  <div className="flex h-12 w-full items-center justify-center">
    <LevelMarker {...props} />
  </div>
);
