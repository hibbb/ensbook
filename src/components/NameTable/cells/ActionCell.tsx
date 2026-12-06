import { useTranslation } from "react-i18next";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faCalendarPlus,
  faCartShopping,
} from "@fortawesome/free-solid-svg-icons";
import { ensActionUrl, isRenewable } from "../../../utils/ens";
import type { NameRecord } from "../../../types/ensNames";

export function ActionCell({
  record,
  onReminder,
}: {
  record: NameRecord;
  onReminder?: (record: NameRecord) => void;
}) {
  const { t } = useTranslation();
  const renewable = isRenewable(record.status);
  const actionUrl = ensActionUrl(record);
  if (!actionUrl) return <span className="text-gray-300">—</span>;
  return (
    <div className="h-12 flex gap-3 items-center">
      <a
        className="inline-flex items-center gap-1.5 text-sm text-link"
        href={actionUrl}
        target="_blank"
        rel="noopener noreferrer"
      >
        {t(renewable ? "table.cell.renew" : "table.cell.register")}
        <FontAwesomeIcon
          icon={renewable ? faCalendarPlus : faCartShopping}
          size="xs"
          aria-hidden="true"
        />
      </a>
      {renewable &&
        onReminder &&
        (record.status === "Grace" ? record.releaseTime : record.expiryTime) >
          Date.now() / 1000 && (
          <button
            type="button"
            className="text-amber-500"
            title={t("table.cell.set_reminder")}
            aria-label={t("table.cell.set_reminder")}
            onClick={() => onReminder(record)}
          >
            <FontAwesomeIcon icon={faBell} size="xs" />
          </button>
        )}
    </div>
  );
}
