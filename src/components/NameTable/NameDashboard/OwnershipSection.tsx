import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../../types/ensNames";
import { AddressValue } from "./CopyValue";
import { DashboardFields } from "./DashboardFields";

export function OwnershipSection({
  record,
  isLoading,
  canViewPortfolio,
  cached,
}: {
  record: NameRecord;
  isLoading: boolean;
  canViewPortfolio?: boolean;
  cached: boolean;
}) {
  const { t } = useTranslation();
  return (
    <section className="space-y-2">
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
        <DashboardFields>
          {record.protocol === "v1" && (
            <div>
              <dt className="text-gray-600">{t("dashboard.wrapping")}</dt>
              <dd>
                {record.v1WrapperState === "unknown"
                  ? t("common.unknown")
                  : t(`dashboard.${record.v1WrapperState}`)}
              </dd>
            </div>
          )}
          <div>
            <dt className="text-gray-600">{t("table.cell.owner_addr")}</dt>
            <dd>
              {record.owner ? (
                <AddressValue
                  value={record.owner}
                  label={t("table.cell.owner_addr")}
                  primaryName={record.ownerPrimaryName}
                  cached={cached}
                />
              ) : (
                t("common.unknown")
              )}
            </dd>
          </div>
          {canViewPortfolio && record.owner && (
            <div>
              <dt className="sr-only">{t("table.header.owner")}</dt>
              <dd className="col-span-full">
                <Link
                  to={`/account/${record.owner}`}
                  className="text-xs text-text-main hover:underline"
                >
                  {t("dashboard.owner_portfolio")}
                </Link>
              </dd>
            </div>
          )}
        </DashboardFields>
      )}
    </section>
  );
}
