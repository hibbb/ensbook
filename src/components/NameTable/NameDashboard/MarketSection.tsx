import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { SimpleMarketData } from "../../../types/marketData";
import { ETHERSCAN_BASE_URL, OPENSEA_API_KEY } from "../../../config/env";
import { openSeaRateLimiter } from "../../../services/market/opensea";
import {
  formatCountdown,
  formatDate,
  truncateAddress,
} from "../../../utils/format";
import { RecentSales } from "./RecentSales";

export function MarketSection({
  asset,
  now,
  market,
  grace,
}: {
  asset: Parameters<typeof openSeaRateLimiter.preferAsset>[0];
  now: number;
  market: SimpleMarketData;
  grace: boolean;
}) {
  const { t } = useTranslation();
  const { contract, tokenId } = asset;
  useEffect(
    () => openSeaRateLimiter.preferAsset({ contract, tokenId }),
    [contract, tokenId],
  );
  return (
    <section>
      <h3>{t("table.header.market")} · OpenSea</h3>
      <dl className="space-y-2">
        {(["listing", "offer"] as const).map((side) => {
          const quote = market[side];
          const failed = market[`${side}Unavailable`];
          const loading = market[`${side}Loading`];
          return (
            <div
              key={side}
              className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2"
            >
              <dt className="text-gray-600">{t(`dashboard.${side}`)}</dt>
              <dd className="break-all text-right">
                {quote ? (
                  <a
                    href={quote.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`font-mono hover:underline ${side === "offer" ? "text-purple-700" : "text-cyan-700"}`}
                  >
                    {quote.exactAmount ?? quote.amount}{" "}
                    <span className="whitespace-nowrap">{quote.currency}</span>
                  </a>
                ) : (
                  !failed &&
                  (loading
                    ? t("common.loading")
                    : quote === null
                      ? t(`market.no_${side}`)
                      : t("common.unknown"))
                )}
                {failed && (
                  <span className="block text-xs text-amber-800">
                    {t(
                      quote
                        ? "dashboard.outdated"
                        : `market.${side}_unavailable`,
                    )}
                  </span>
                )}
              </dd>
              {quote &&
                (quote.maker ||
                  quote.createdAt ||
                  quote.expiresAt ||
                  quote.scope) && (
                  <dd className="col-span-full">
                    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2 text-xs [&>dd]:text-right [&>dt]:text-gray-600">
                      {quote.scope && (
                        <>
                          <dt>{t("dashboard.offer_scope")}</dt>
                          <dd>{t(`dashboard.scope_${quote.scope}`)}</dd>
                        </>
                      )}
                      {quote.maker && (
                        <>
                          <dt>
                            {t(
                              side === "listing"
                                ? "dashboard.seller"
                                : "dashboard.bidder",
                            )}
                          </dt>
                          <dd>
                            <a
                              href={`${ETHERSCAN_BASE_URL}/address/${quote.maker}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-cyan-700 hover:underline"
                              title={quote.maker}
                            >
                              {truncateAddress(quote.maker)}
                            </a>
                          </dd>
                        </>
                      )}
                      {quote.createdAt && (
                        <>
                          <dt>{t("dashboard.order_created")}</dt>
                          <dd className="font-mono">
                            {formatDate(quote.createdAt)}
                          </dd>
                        </>
                      )}
                      {quote.expiresAt && (
                        <>
                          <dt>{t("dashboard.order_expires")}</dt>
                          <dd className="font-mono">
                            {formatDate(quote.expiresAt)}
                          </dd>
                          <dt>{t("dashboard.order_time_left")}</dt>
                          <dd
                            className={
                              quote.expiresAt <= now
                                ? "text-amber-800"
                                : "font-mono"
                            }
                          >
                            {quote.expiresAt > now
                              ? formatCountdown(quote.expiresAt - now)
                              : t("dashboard.order_ended")}
                          </dd>
                        </>
                      )}
                    </dl>
                  </dd>
                )}
            </div>
          );
        })}
      </dl>
      {grace && (
        <p className="mt-2 text-xs text-amber-800">
          {t("dashboard.grace_orders")}
        </p>
      )}
      {OPENSEA_API_KEY && <RecentSales asset={asset} />}
    </section>
  );
}
