import { queryOptions, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ETHERSCAN_BASE_URL } from "../../../config/env";
import { fetchRecentSales } from "../../../services/market/opensea";
import { formatDate } from "../../../utils/format";

type Asset = Parameters<typeof fetchRecentSales>[0];

export function RecentSales({
  asset,
  cached,
}: {
  asset: Asset;
  cached: boolean;
}) {
  const { t } = useTranslation();
  const query = useQuery(
    queryOptions({
      queryKey: [
        "market-sales",
        1,
        asset.contract.toLowerCase(),
        asset.tokenId,
      ],
      queryFn: ({ signal }) => fetchRecentSales(asset, signal),
      enabled: !cached,
      subscribed: !cached,
      staleTime: 300_000,
      gcTime: 1_800_000,
      retry: false,
      refetchOnWindowFocus: false,
    }),
  );
  return (
    <div className="space-y-0.5" aria-busy={query.isFetching}>
      <h4 className="flex min-h-7 items-center font-semibold">
        {t("dashboard.recent_sales")}
      </h4>
      {query.isPending && (
        <p>
          {t(
            cached
              ? "common.unknown"
              : query.isPaused
                ? "dashboard.paused"
                : "common.loading",
          )}
        </p>
      )}
      {query.data && (
        <>
          <ul className="space-y-0.5">
            {query.data.sales.map(({ transaction, amount, currency, time }) => (
              <li
                key={transaction}
                className="flex min-h-7 flex-wrap items-center justify-between gap-x-3"
              >
                <span className="text-xs text-gray-600">
                  {formatDate(time)}
                </span>
                <a
                  href={`${ETHERSCAN_BASE_URL}/tx/${transaction}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={t("dashboard.view_sale")}
                  className="break-all font-mono text-xs text-link-hover hover:underline"
                >
                  {amount} <span className="whitespace-nowrap">{currency}</span>
                </a>
              </li>
            ))}
          </ul>
          {query.data.partial && (
            <p className="text-xs text-amber-800">
              {t("dashboard.partial_sales")}
            </p>
          )}
          {query.data.sales.length === 0 &&
            !query.data.partial &&
            !query.isError && (
              <p className="text-xs text-gray-600">{t("dashboard.no_sales")}</p>
            )}
        </>
      )}
      {query.isError && (
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-amber-800">
          {t(query.data ? "dashboard.sales_stale" : "dashboard.sales_failed")}
          <button
            type="button"
            className="min-h-8 text-link-hover underline"
            disabled={cached || query.isFetching || query.isPaused}
            onClick={() => void query.refetch()}
          >
            {t("common.retry")}
          </button>
        </p>
      )}
    </div>
  );
}
