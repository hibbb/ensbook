import { useTranslation } from "react-i18next";
import type { SimpleMarketData } from "../../../types/marketData";

export function MarketSection({
  market,
  grace,
}: {
  market: SimpleMarketData;
  grace: boolean;
}) {
  const { t } = useTranslation();
  return (
    <section>
      <h3>{t("table.header.market")} · OpenSea</h3>
      <dl className="space-y-2">
        {(["listing", "offer"] as const).map((side) => {
          const quote = market[side];
          const failed = market[`${side}Unavailable`];
          const loading = market[`${side}Loading`];
          return (
            <div key={side} className="flex flex-wrap justify-between gap-x-2">
              <dt className="text-gray-600">{t(`dashboard.${side}`)}</dt>
              <dd className="text-right">
                {quote ? (
                  <a
                    href={quote.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`font-mono hover:underline ${side === "offer" ? "text-purple-700" : "text-cyan-700"}`}
                  >
                    {quote.amount} {quote.currency}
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
            </div>
          );
        })}
      </dl>
      {grace && (
        <p className="mt-2 text-xs text-amber-800">
          {t("market.grace_warning")}
        </p>
      )}
    </section>
  );
}
