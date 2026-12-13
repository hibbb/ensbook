import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../../types/ensNames";
import { CopyValue } from "./CopyValue";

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
          {record.owner && record.ownerPrimaryName && (
            <div>
              <dt className="text-gray-600">{t("table.cell.primary_name")}</dt>
              <dd>
                <CopyValue
                  value={record.ownerPrimaryName}
                  label={t("table.cell.primary_name")}
                />
              </dd>
            </div>
          )}
          <div>
            <dt className="text-gray-600">{t("table.cell.owner_addr")}</dt>
            <dd>
              {record.owner ? (
                <CopyValue
                  value={record.owner}
                  label={t("table.cell.owner_addr")}
                />
              ) : (
                t("common.unknown")
              )}
            </dd>
          </div>
        </dl>
      )}
    </section>
  );
}
