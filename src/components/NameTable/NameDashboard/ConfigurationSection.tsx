import { faRotateRight } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useTranslation } from "react-i18next";
import { isAddressEqual } from "viem";
import { ETHERSCAN_BASE_URL } from "../../../config/env";
import { useDashboardAddresses } from "../../../hooks/useDashboardAddresses";
import type { DashboardTarget } from "../../../services/rpc/fetchDashboardAddress";
import { CopyValue } from "./CopyValue";

export function ConfigurationSection({ target }: { target: DashboardTarget }) {
  const { t } = useTranslation();
  const queries = useDashboardAddresses(target);
  const busy = queries.some((query) => query.isFetching);
  return (
    <section className="col-span-full border-t border-gray-200 pt-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="!mb-0">{t("dashboard.configuration")}</h3>
        <button
          type="button"
          className="flex min-h-8 items-center gap-1 text-xs text-cyan-700 disabled:text-gray-500"
          disabled={busy}
          onClick={() => queries.forEach((query) => void query.refetch())}
        >
          <FontAwesomeIcon
            icon={faRotateRight}
            className={busy ? "motion-safe:animate-spin" : ""}
          />
          {t(busy ? "dashboard.updating" : "dashboard.refresh")}
        </button>
      </div>
      <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {queries.map((query, index) => {
          const field = target.fields[index];
          const label = t(`dashboard.${field}`);
          const value = query.data?.address;
          const classification = query.data?.classification;
          const unverified = classification === "unverified";
          const sameOwner =
            field === "manager" && value && isAddressEqual(target.owner, value);
          return (
            <div key={field} className="min-w-0" aria-busy={query.isFetching}>
              <dt className="flex flex-wrap items-baseline justify-between gap-x-2 text-gray-600">
                {label}
                {query.data && (
                  <span className="text-xs text-gray-500">
                    {t("dashboard.block", { number: query.data.blockNumber })}
                  </span>
                )}
              </dt>
              <dd>
                {query.isPending && (
                  <span>
                    {t(query.isPaused ? "dashboard.paused" : "common.loading")}
                  </span>
                )}
                {value === null && (
                  <span>
                    {t(
                      field === "v2Resolver"
                        ? "dashboard.no_direct_resolver"
                        : "dashboard.unset",
                    )}
                  </span>
                )}
                {classification && (
                  <span className={unverified ? "text-amber-800" : undefined}>
                    {t(`dashboard.contract_type.${classification}`)}
                  </span>
                )}
                {sameOwner && <span>{t("dashboard.same_owner")}</span>}
                {value && !sameOwner && classification !== "standard" && (
                  <CopyValue label={label} value={value} />
                )}
                {value && classification && classification !== "standard" && (
                  <a
                    href={`${ETHERSCAN_BASE_URL}/address/${value}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-cyan-700 underline"
                    aria-label={t("dashboard.contract_explorer", { label })}
                  >
                    Etherscan
                  </a>
                )}
                {(query.isError || unverified) && (
                  <div className="flex items-center gap-2 text-xs text-amber-800">
                    {query.isError &&
                      t(query.data ? "dashboard.stale" : "dashboard.error")}
                    <button
                      type="button"
                      disabled={query.isFetching}
                      className="min-h-8 text-cyan-700 underline"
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
      </dl>
    </section>
  );
}
