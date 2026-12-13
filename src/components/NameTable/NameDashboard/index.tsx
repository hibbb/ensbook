import { Component, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../../types/ensNames";
import type { SimpleMarketData } from "../../../types/marketData";
import { STATUS_COLOR_BG, STATUS_COLOR_TEXT } from "../../../config/constants";
import { currentAsset, isRenewable } from "../../../utils/ens";
import { getAvailableLookups } from "../../../utils/lookupProvider";
import { dashboardTarget } from "../../../hooks/useDashboardAddresses";
import { BaseModal } from "../../ui/BaseModal";
import { useMarketData } from "../../../hooks/useMarketData";
import { ConfigurationSection } from "./ConfigurationSection";
import { LifecycleSection } from "./LifecycleSection";
import { MarketSection } from "./MarketSection";
import { OwnershipSection } from "./OwnershipSection";

interface DashboardProps {
  record: NameRecord;
  now: number;
  isLoading: boolean;
  isOwnerLoading: boolean;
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

export function DashboardContent({
  record,
  now,
  isLoading,
  isOwnerLoading,
  market,
}: DashboardProps & { market: SimpleMarketData }) {
  const { t } = useTranslation();
  const showOwnership = !isLoading && isRenewable(record.status);
  const asset = showOwnership ? currentAsset(record) : null;
  const target =
    showOwnership && !isOwnerLoading ? dashboardTarget(record, now) : null;
  return (
    <div className="space-y-5 px-4 py-4 text-sm leading-5 sm:px-6 sm:py-5 [&_h3]:mb-2 [&_h3]:font-bold">
      {record.stale && (
        <p className="text-amber-800">{t("common.query_failed")}</p>
      )}
      <div className="grid gap-5 sm:grid-cols-2 sm:gap-x-8 [&>section]:min-w-0">
        <LifecycleSection record={record} now={now} isLoading={isLoading} />
        {asset && (
          <MarketSection
            asset={asset}
            now={now}
            market={market}
            grace={record.status === "Grace"}
          />
        )}
      </div>
      {showOwnership && (
        <div className="grid gap-5 border-t border-gray-200 pt-4 sm:grid-cols-2 sm:gap-x-8 [&>section]:min-w-0">
          <OwnershipSection record={record} isLoading={isOwnerLoading} />
          {target && <ConfigurationSection target={target} />}
        </div>
      )}
      <div className="border-t border-gray-200 pt-4">
        <Resources record={record} />
      </div>
    </div>
  );
}

function DashboardBody(props: DashboardProps) {
  // Share cached and in-flight quotes with the visible table row.
  const { data } = useMarketData(props.record, !props.isLoading);
  return <DashboardContent {...props} market={data} />;
}

export function NameDashboard({
  trigger,
  fallbackFocusRef,
  onClose,
  ...props
}: DashboardProps & {
  trigger: HTMLButtonElement;
  fallbackFocusRef: RefObject<HTMLElement>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { record, isLoading } = props;
  return (
    <BaseModal
      isOpen
      onClose={onClose}
      returnFocusTo={trigger}
      fallbackFocusRef={fallbackFocusRef}
      fullScreenOnMobile
      maxWidth="max-w-4xl"
      zIndex={10000}
      closeLabel={t("dashboard.close")}
      title={
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <h2 className="text-lg font-bold [overflow-wrap:anywhere]">
            {record.label}.eth
          </h2>
          {!isLoading && record.protocol !== "unknown" && (
            <span className="text-xs text-gray-600">
              ENS {record.protocol.toUpperCase()}
            </span>
          )}
          {!isLoading && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${STATUS_COLOR_BG[record.status]} ${STATUS_COLOR_TEXT[record.status]}`}
            >
              {t(`status.${record.status.toLowerCase()}`)}
            </span>
          )}
        </div>
      }
    >
      <DashboardBoundary fallback={t("dashboard.failed")}>
        <DashboardBody {...props} />
      </DashboardBoundary>
    </BaseModal>
  );
}
