import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../../types/ensNames";
import { estimatePremiumUsd } from "../../../utils/ens";
import {
  formatCountdown,
  formatDate,
  formatPremiumUsd,
} from "../../../utils/format";
import { stageEnd, timeline } from "../timeline";
import { DashboardFields } from "./DashboardFields";

interface LifecycleProps {
  record: NameRecord;
  now: number;
  isLoading: boolean;
}

export function LifecycleSection({ record, now, isLoading }: LifecycleProps) {
  const { t } = useTranslation();
  const end = stageEnd(record);
  return (
    <section className="space-y-2">
      <h3>{t("dashboard.lifecycle")}</h3>
      {isLoading ? (
        <p>{t("common.loading")}</p>
      ) : record.status === "Unknown" ? (
        <p>{t("table.cell.unknown_status")}</p>
      ) : (
        <DashboardFields>
          {timeline(record, now).map(({ key, time }) => (
            <div
              key={key}
              className={
                key === "current_time" ? "text-link-hover" : "text-gray-600"
              }
            >
              <dt>{t(`table.cell.${key}`)}</dt>
              <dd className="font-mono">{formatDate(time)}</dd>
            </div>
          ))}
          {!!end && (
            <div className="font-semibold">
              <dt>{t("dashboard.remaining")}</dt>
              <dd className="font-mono font-medium">
                {end > now ? formatCountdown(end - now) : t("dashboard.ended")}
              </dd>
            </div>
          )}
          {!record.stale &&
            ["Available", "Released", "Premium"].includes(record.status) && (
              <div>
                <dt className="text-gray-600">{t("dashboard.registration")}</dt>
                <dd>
                  {record.registrationEligibility === "unknown"
                    ? t("common.unknown")
                    : t(`dashboard.${record.registrationEligibility}`)}
                </dd>
              </div>
            )}
          {record.status === "Premium" && (
            <div className="text-purple-700">
              <dt>{t("table.cell.premium_amount")}</dt>
              <dd className="font-mono">
                {formatPremiumUsd(estimatePremiumUsd(record.releaseTime, now))}
              </dd>
            </div>
          )}
        </DashboardFields>
      )}
      {!isLoading && record.status === "Premium" && (
        <p className="text-xs text-gray-600">
          {t("table.cell.premium_estimate")}
        </p>
      )}
    </section>
  );
}
