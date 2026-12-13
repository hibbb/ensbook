import { Component, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../../types/ensNames";
import type { SimpleMarketData } from "../../../types/marketData";
import { STATUS_COLOR_BG, STATUS_COLOR_TEXT } from "../../../config/constants";
import { currentAsset, isRenewable } from "../../../utils/ens";
import { getAvailableLookups } from "../../../utils/lookupProvider";
import { dashboardTarget } from "../../../hooks/useDashboardAddresses";
import { ConfigurationSection } from "./ConfigurationSection";
import { LifecycleSection } from "./LifecycleSection";
import { MarketSection } from "./MarketSection";
import { OwnershipSection } from "./OwnershipSection";

interface DashboardProps {
  id: string;
  record: NameRecord;
  now: number;
  isLoading: boolean;
  isOwnerLoading: boolean;
  market: SimpleMarketData;
}

class DashboardBoundary extends Component<{
  children: ReactNode;
  fallback: string;
}> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? (
      <p role="alert">{this.props.fallback}</p>
    ) : (
      this.props.children
    );
  }
}

function Resources({ record }: { record: NameRecord }) {
  const { t } = useTranslation();
  return (
    <section>
      <h3>{t("dashboard.resources")}</h3>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1 [overflow-wrap:anywhere] md:grid-cols-4">
        {getAvailableLookups(record).map((item) => (
          <a
            key={item.key}
            href={item.getLink(record)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center gap-2 rounded-md text-text-main hover:text-cyan-700 hover:underline"
          >
            <img
              src={item.icon}
              alt=""
              className="size-5 shrink-0 rounded-md object-contain"
            />
            <span className="font-semibold">
              {item.name}
              <span className="block text-xs font-normal text-gray-600">
                {t(`dashboard.sites.${item.key}`)}
              </span>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}

function DashboardContent({
  record,
  now,
  isLoading,
  isOwnerLoading,
  market,
}: DashboardProps) {
  const { t } = useTranslation();
  const showOwnership = !isLoading && isRenewable(record.status);
  const asset = showOwnership ? currentAsset(record) : null;
  const target =
    showOwnership && !isOwnerLoading ? dashboardTarget(record, now) : null;
  const version =
    showOwnership && record.protocol !== "unknown"
      ? record.protocol.toUpperCase()
      : null;
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-bold [overflow-wrap:anywhere]">
          {record.label}.eth
        </h2>
        {version && (
          <span className="text-xs font-semibold text-gray-600">
            ENS {version}
          </span>
        )}
        {!isLoading && (
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COLOR_BG[record.status]} ${STATUS_COLOR_TEXT[record.status]}`}
          >
            {t(`status.${record.status.toLowerCase()}`)}
          </span>
        )}
      </div>
      {record.stale && (
        <p className="mt-2 text-amber-800">{t("common.query_failed")}</p>
      )}
      <div className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 [&>section]:min-w-0 [&_h3]:mb-2 [&_h3]:font-bold">
        <LifecycleSection record={record} now={now} isLoading={isLoading} />
        {showOwnership && (
          <>
            {asset && (
              <MarketSection
                asset={asset}
                now={now}
                market={market}
                grace={record.status === "Grace"}
              />
            )}
            <OwnershipSection record={record} isLoading={isOwnerLoading} />
            {target && <ConfigurationSection target={target} />}
          </>
        )}
        <div
          className={
            showOwnership
              ? "col-span-full border-t border-gray-200 pt-3"
              : "lg:col-span-2"
          }
        >
          <Resources record={record} />
        </div>
      </div>
    </>
  );
}

// Only the original name row participates in visibility-based market queries.
export function NameDashboard(props: DashboardProps) {
  const { t } = useTranslation();
  return (
    <tr>
      <td colSpan={8} className="bg-white">
        {/* Keep details within the table's scrollport, even when its columns overflow. */}
        <section
          id={props.id}
          aria-label={t("dashboard.title", {
            name: `${props.record.label}.eth`,
          })}
          className="sticky left-0 w-full supports-[width:1cqi]:w-[100cqi] border-l-2 border-link px-4 py-4 text-[13px] leading-5 sm:px-6"
        >
          <DashboardBoundary fallback={t("dashboard.failed")}>
            <DashboardContent {...props} />
          </DashboardBoundary>
        </section>
      </td>
    </tr>
  );
}
