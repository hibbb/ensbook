import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../../types/ensNames";
import { estimatePremiumUsd } from "../../../utils/ens";
import { formatDate, formatPremiumUsd } from "../../../utils/format";
import { stageEnd, timeline } from "../timeline";

function countdown(seconds: number) {
  const days = Math.floor(seconds / 86400);
  const clock = [
    Math.floor(seconds / 3600) % 24,
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
  return days ? `${days}d ${clock}` : clock;
}

interface LifecycleProps {
  record: NameRecord;
  now: number;
  isLoading: boolean;
}

export function LifecycleSection({ record, now, isLoading }: LifecycleProps) {
  const { t } = useTranslation();
  const end = stageEnd(record);
  return (
    <section>
      <h3>{t("dashboard.lifecycle")}</h3>
      {isLoading ? (
        <p>{t("common.loading")}</p>
      ) : record.status === "Unknown" ? (
        <p>{t("table.cell.unknown_status")}</p>
      ) : (
        <dl className="space-y-1">
          {timeline(record, now).map(({ key, time }) => (
            <div
              key={key}
              className={`flex flex-wrap justify-between gap-x-2 ${key === "current_time" ? "text-cyan-700" : "text-gray-600"}`}
            >
              <dt>{t(`table.cell.${key}`)}</dt>
              <dd className="font-mono text-xs leading-5">
                {formatDate(time)}
              </dd>
            </div>
          ))}
          {!!end && (
            <div className="flex flex-wrap justify-between gap-x-2 font-semibold">
              <dt>{t("dashboard.remaining")}</dt>
              <dd className="font-mono font-medium">
                {end > now ? countdown(end - now) : t("dashboard.ended")}
              </dd>
            </div>
          )}
          {!record.stale &&
            ["Available", "Released", "Premium"].includes(record.status) && (
              <div className="flex flex-wrap justify-between gap-x-2">
                <dt>{t("dashboard.registration")}</dt>
                <dd>
                  {record.registrationEligibility === "unknown"
                    ? t("common.unknown")
                    : t(`dashboard.${record.registrationEligibility}`)}
                </dd>
              </div>
            )}
          {record.status === "Premium" && (
            <div className="flex flex-wrap justify-between gap-x-2 text-purple-700">
              <dt>{t("table.cell.premium_amount")}</dt>
              <dd className="font-mono">
                {formatPremiumUsd(estimatePremiumUsd(record.releaseTime, now))}
              </dd>
            </div>
          )}
        </dl>
      )}
      {!isLoading && record.status === "Premium" && (
        <p className="mt-2 text-xs text-gray-600">
          {t("table.cell.premium_estimate")}
        </p>
      )}
    </section>
  );
}
