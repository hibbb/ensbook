import { useTranslation } from "react-i18next";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faBell,
  faCalendarPlus,
  faCartShopping,
} from "@fortawesome/free-solid-svg-icons";
import { ensActionUrl, isRenewable } from "../../../utils/ens";
import type { NameRecord } from "../../../types/ensNames";
import { Tooltip } from "../../ui/Tooltip";

export function ActionCell({
  record,
  onReminder,
  inDashboard = false,
  now = Date.now() / 1000,
}: {
  record: NameRecord;
  inDashboard?: boolean;
  now?: number;
  onReminder?: (record: NameRecord) => void;
}) {
  const { t } = useTranslation();
  const renewable = isRenewable(record.status);
  const actionUrl = ensActionUrl(record);
  if (!actionUrl) return <span className="text-gray-300">—</span>;
  return (
    <div
      className={`flex flex-wrap items-center gap-3 ${inDashboard ? "" : "h-12"}`}
    >
      <Tooltip
        content={t(
          renewable
            ? "table.cell.renew_in_ens_app"
            : "table.cell.register_in_ens_app",
        )}
        zIndex={inDashboard ? 10001 : undefined}
      >
        <a
          className={`inline-flex items-center gap-1.5 text-sm text-link ${inDashboard ? "rounded-lg px-2.5 py-1.5" : ""}`}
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
      </Tooltip>
      {renewable &&
        onReminder &&
        (record.status === "Grace" ? record.releaseTime : record.expiryTime) >
          now && (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-amber-500"
            title={t("table.cell.set_reminder")}
            aria-label={t("table.cell.set_reminder")}
            onClick={() => onReminder(record)}
          >
            <FontAwesomeIcon icon={faBell} size="xs" />
            {inDashboard && t("table.cell.set_reminder")}
          </button>
        )}
    </div>
  );
}
