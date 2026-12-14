import { faRotateRight } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import { isAddressEqual } from "viem";
import { useDashboardAddresses } from "../../../hooks/useDashboardAddresses";
import type { DashboardTarget } from "../../../services/rpc/fetchDashboardAddress";
import { AddressValue } from "./CopyValue";
import { DashboardFields } from "./DashboardFields";

export function ConfigurationSection({
  target,
  cached,
}: {
  target: DashboardTarget;
  cached: boolean;
}) {
  const { t } = useTranslation();
  const queries = useDashboardAddresses(target, !cached);
  const busy = queries.some((query) => query.isFetching);
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-x-3">
        <h3 className="min-w-0">{t("dashboard.configuration")}</h3>
        <button
          type="button"
          className="flex min-h-7 shrink-0 items-center gap-1 text-xs text-link-hover disabled:text-gray-500"
          disabled={cached || busy}
          onClick={() => queries.forEach((query) => void query.refetch())}
        >
          <FontAwesomeIcon
            icon={faRotateRight}
            className={busy ? "motion-safe:animate-spin" : ""}
          />
          {t(busy ? "dashboard.updating" : "dashboard.refresh")}
        </button>
      </div>
      <DashboardFields>
        {queries.map((query, index) => {
          const field = target.fields[index];
          const label = t(`dashboard.${field}`);
          const data = query.data;
          const fromCache =
            !!data &&
            (cached ||
              query.isError ||
              data.blockNumber !== target.blockNumber);
          const value = data?.address;
          const classification = data?.classification;
          const unverified = classification === "unverified";
          const sameOwner =
            field === "manager" && value && isAddressEqual(target.owner, value);
          const detail = classification
            ? t(`dashboard.contract_type.${classification}`)
            : sameOwner
              ? t("dashboard.same_owner")
              : null;
          return (
            <div key={field} className="min-w-0" aria-busy={query.isFetching}>
              <dt className="text-gray-600">
                {label}
                {fromCache && (
                  <span className="ml-1 text-xs text-amber-800">
                    {t("dashboard.cached_value")}
                  </span>
                )}
                {detail && (
                  <span
                    className={`block text-xs leading-4 ${unverified ? "text-amber-800" : "text-gray-500"}`}
                  >
                    {detail}
                  </span>
                )}
              </dt>
              <dd>
                {query.isPending &&
                  t(
                    cached
                      ? "common.unknown"
                      : query.isPaused
                        ? "dashboard.paused"
                        : "common.loading",
                  )}
                {value === null &&
                  t(
                    field === "v2Resolver"
                      ? "dashboard.no_direct_resolver"
                      : "dashboard.unset",
                  )}
                {value && (
                  <AddressValue
                    label={label}
                    value={value}
                    cached={fromCache}
                    showCopy={!fromCache}
                    showPrimaryName={field !== "ethAddress"}
                  />
                )}
                {(query.isError || unverified) && (
                  <div className="flex flex-wrap items-center justify-end gap-x-2 text-amber-800">
                    {query.isError &&
                      t(query.data ? "dashboard.stale" : "dashboard.error")}
                    <button
                      type="button"
                      disabled={cached || query.isFetching}
                      className="min-h-7 text-link-hover underline"
                      aria-label={t("dashboard.retry", { label })}
                      onClick={() => void query.refetch()}
                    >
                      {t("common.retry")}
                    </button>
                  </div>
                )}
              </dd>
            </div>
          );
        })}
      </DashboardFields>
    </section>
  );
}
