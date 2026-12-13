import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../../types/ensNames";
import { AddressValue, CopyButton } from "./CopyValue";
import { DashboardFields } from "./DashboardFields";

export function OwnershipSection({
  record,
  isLoading,
  canViewPortfolio,
}: {
  record: NameRecord;
  isLoading: boolean;
  canViewPortfolio?: boolean;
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
          {record.owner && record.ownerPrimaryName && (
            <div>
              <dt className="text-gray-600">{t("table.cell.primary_name")}</dt>
              <dd>
                <span className="inline-flex max-w-full items-center gap-1.5 align-middle">
                  {canViewPortfolio ? (
                    <Link
                      to={`/account/${record.owner}`}
                      className="min-w-0 font-medium text-text-main [overflow-wrap:anywhere] hover:underline"
                    >
                      {record.ownerPrimaryName}
                    </Link>
                  ) : (
                    <span className="min-w-0 font-medium [overflow-wrap:anywhere]">
                      {record.ownerPrimaryName}
                    </span>
                  )}
                  <CopyButton
                    value={record.ownerPrimaryName}
                    label={t("table.cell.primary_name")}
                  />
                </span>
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
                />
              ) : (
                t("common.unknown")
              )}
            </dd>
          </div>
          {canViewPortfolio && record.owner && !record.ownerPrimaryName && (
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
