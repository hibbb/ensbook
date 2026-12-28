import { Fragment, useEffect } from "react";
import { useTranslation } from "react-i18next";
import type { SimpleMarketData } from "../../../types/marketData";
import { OPENSEA_API_KEY } from "../../../config/env";
import { openSeaRateLimiter } from "../../../services/market/opensea";
import { formatCountdown } from "../../../utils/format";
import { AddressValue } from "./CopyValue";
import { DashboardFields } from "./DashboardFields";
import { RecentSales } from "./RecentSales";

export function MarketSection({
  asset,
  now,
  market,
  grace,
  cached,
}: {
  asset: Parameters<typeof openSeaRateLimiter.preferAsset>[0];
  now: number;
  market: SimpleMarketData;
  grace: boolean;
  cached: boolean;
}) {
  const { t } = useTranslation();
  const { contract, tokenId } = asset;
  useEffect(
    () =>
      cached
        ? undefined
        : openSeaRateLimiter.preferAsset({ contract, tokenId }),
    [cached, contract, tokenId],
  );
  return (
    <section className="space-y-2">
      <h3>{t("table.header.market")} · OpenSea</h3>
      <DashboardFields>
        {(["listing", "offer"] as const).map((side) => {
          const quote = market[side];
          const failed = market[`${side}Unavailable`];
          const loading = market[`${side}Loading`];
          const makerLabel = t(
            side === "listing" ? "dashboard.seller" : "dashboard.bidder",
          );
          return (
            <Fragment key={side}>
              <div>
                <dt className="text-gray-600">{t(`dashboard.${side}`)}</dt>
                <dd className="break-all">
                  {quote ? (
                    <a
                      href={quote.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`font-mono hover:underline ${side === "offer" ? "text-purple-600" : "text-text-main"}`}
                    >
                      {quote.exactAmount ?? quote.amount}{" "}
                      <span className="whitespace-nowrap">
                        {quote.currency}
                      </span>
                    </a>
                  ) : (
                    !failed &&
                    (loading
                      ? t("common.loading")
                      : quote === null
                        ? t(`market.no_${side}`)
                        : t("common.unknown"))
                  )}
                  {quote?.needsRefresh && !failed && (
                    <span className="block text-xs text-amber-800">
                      {t("dashboard.cached_value")}
                    </span>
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
              </div>
              {quote?.scope && (
                <div>
                  <dt className="text-gray-600">
                    {t("dashboard.offer_scope")}
                  </dt>
                  <dd>{t(`dashboard.scope_${quote.scope}`)}</dd>
                </div>
              )}
              {quote?.maker && (
                <div>
                  <dt className="text-gray-600">{makerLabel}</dt>
                  <dd>
                    <AddressValue
                      value={quote.maker}
                      label={makerLabel}
                      cached={cached}
                    />
                  </dd>
                </div>
              )}
              {!!quote?.expiresAt && (
                <div>
                  <dt className="text-gray-600">
                    {t("dashboard.order_time_left")}
                  </dt>
                  <dd
                    className={
                      quote.expiresAt > now ? "font-mono" : "text-amber-800"
                    }
                  >
                    {quote.expiresAt > now
                      ? formatCountdown(quote.expiresAt - now)
                      : t("dashboard.order_ended")}
                  </dd>
                </div>
              )}
            </Fragment>
          );
        })}
      </DashboardFields>
      {grace && (
        <p className="text-xs text-amber-800">{t("dashboard.grace_orders")}</p>
      )}
      {OPENSEA_API_KEY && <RecentSales asset={asset} cached={cached} />}
    </section>
  );
}
