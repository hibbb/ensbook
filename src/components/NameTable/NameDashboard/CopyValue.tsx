import { faCopy } from "@fortawesome/free-regular-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import { copyText } from "../../../utils/copyText";

export function CopyValue({ value, label }: { value: string; label: string }) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      aria-label={t("dashboard.copy", { label, value })}
      onClick={() => void copyText(value, label, t)}
      className="flex min-h-9 w-full items-center justify-between gap-2 text-left hover:text-cyan-700"
    >
      <span className="font-mono text-xs [overflow-wrap:anywhere]">
        {value}
      </span>
      <FontAwesomeIcon icon={faCopy} className="shrink-0 text-cyan-700" />
    </button>
  );
}
