import { faCopy } from "@fortawesome/free-regular-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../../types/ensNames";
import { copyText } from "../../../utils/copyText";

function CopyValue({
  value,
  primary = false,
}: {
  value: string;
  primary?: boolean;
}) {
  const { t } = useTranslation();
  const label = t(
    primary ? "table.cell.primary_name" : "table.cell.owner_addr",
  );
  return (
    <div>
      <dt className="text-gray-600">{label}</dt>
      <dd>
        <button
          type="button"
          aria-label={`${t(primary ? "table.cell.copy_primary" : "table.cell.copy_addr")} ${value}`}
          onClick={() => void copyText(value, label, t)}
          className="flex min-h-9 w-full items-center justify-between gap-2 text-left hover:text-cyan-700"
        >
          <span className="font-mono text-xs [overflow-wrap:anywhere]">
            {value}
          </span>
          <FontAwesomeIcon icon={faCopy} className="shrink-0 text-cyan-700" />
        </button>
      </dd>
    </div>
  );
}

export function OwnershipSection({
  record,
  isLoading,
}: {
  record: NameRecord;
  isLoading: boolean;
}) {
  const { t } = useTranslation();
  return (
    <section>
      <h3>
        {t(
          record.status === "Grace"
            ? "dashboard.holder_at_expiry"
            : "table.header.owner",
        )}
      </h3>
      {isLoading ? (
        <p>{t("common.loading")}</p>
      ) : (
        <dl className="space-y-1">
          {record.protocol === "v1" && (
            <div className="flex justify-between gap-2">
              <dt className="text-gray-600">{t("dashboard.wrapping")}</dt>
              <dd>
                {record.v1WrapperState === "unknown"
                  ? t("common.unknown")
                  : t(`dashboard.${record.v1WrapperState}`)}
              </dd>
            </div>
          )}
          {record.owner ? (
            <>
              {record.ownerPrimaryName && (
                <CopyValue value={record.ownerPrimaryName} primary />
              )}
              <CopyValue value={record.owner} />
            </>
          ) : (
            <div>
              <dt>{t("table.cell.owner_addr")}</dt>
              <dd>{t("common.unknown")}</dd>
            </div>
          )}
        </dl>
      )}
    </section>
  );
}
