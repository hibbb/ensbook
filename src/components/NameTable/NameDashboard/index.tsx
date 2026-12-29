import { Component, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import type { NameRecord } from "../../../types/ensNames";
import type { SimpleMarketData } from "../../../types/marketData";
import { STATUS_COLOR_BG, STATUS_COLOR_TEXT } from "../../../config/constants";
import { currentAsset, ensActionUrl, isRenewable } from "../../../utils/ens";
import { getAvailableLookups } from "../../../utils/lookupProvider";
import { dashboardTarget } from "../../../hooks/useDashboardAddresses";
import { BaseModal } from "../../ui/BaseModal";
import { useMarketData } from "../../../hooks/useMarketData";
import { ConfigurationSection } from "./ConfigurationSection";
import { LifecycleSection } from "./LifecycleSection";
import { MarketSection } from "./MarketSection";
import { OwnershipSection } from "./OwnershipSection";

import { MemoEditor } from "../../MemoEditor";
import { ActionCell } from "../cells/ActionCell";
import { ControlCell } from "../cells/ControlCell";
import { LevelMarker } from "../cells/IndexCell";
import { CollectionBadges } from "../cells/NameCell";
import { CopyButton } from "./CopyValue";

interface DashboardProps {
  record: NameRecord;
  now: number;
  isLoading: boolean;
  isOwnerLoading: boolean;
  canViewPortfolio?: boolean;
  onReminder?: (record: NameRecord) => void;
  onDelete?: (record: NameRecord) => void;
  onAddToHome?: (record: NameRecord) => void;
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
    <section className="space-y-2">
      <h3>{t("dashboard.resources")}</h3>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(144px,1fr))] gap-2 [overflow-wrap:anywhere] md:flex md:flex-col md:gap-1">
        {getAvailableLookups(record).map((item) => (
          <a
            key={item.key}
            href={item.getLink(record)}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-11 items-center gap-3 rounded-md text-text-main hover:text-link-hover hover:underline"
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
  canViewPortfolio,
  onReminder,
  onDelete,
  onAddToHome,
}: DashboardProps & { market: SimpleMarketData }) {
  const { t } = useTranslation();
  const showOwnership = !isLoading && isRenewable(record.status);
  const previous =
    showOwnership && isOwnerLoading && !record.stale
      ? record.previousOwnership
      : undefined;
  // The fallback is tied to the same V1 registration and stage by useRecords.
  // Use its original block for cached details, and the live record for actions.
  const displayedRecord = previous
    ? {
        ...record,
        blockNumber: previous.blockNumber,
        owner: previous.owner,
        ownerPrimaryName: previous.primaryName,
        wrapped: previous.v1WrapperState === "wrapped",
        v1WrapperState: previous.v1WrapperState,
      }
    : record;
  const asset = showOwnership ? currentAsset(displayedRecord) : null;
  const hasAction = !isLoading && !!ensActionUrl(record);
  const target =
    showOwnership && (!isOwnerLoading || previous)
      ? dashboardTarget(displayedRecord, now)
      : null;
  const cacheMessage = previous
    ? t("dashboard.cached_details")
    : record.stale
      ? t("dashboard.stale")
      : "";
  return (
    <div className="px-4 pt-2 pb-4 text-sm leading-5 sm:px-6 sm:pb-5 [&_h3]:flex [&_h3]:min-h-7 [&_h3]:items-center [&_h3]:font-bold [&_h3]:text-[15px] [&_h3]:tracking-tight">
      <p
        role="status"
        className="mb-1 min-h-8 empty:!min-h-2 text-xs leading-4 text-amber-800 sm:min-h-4"
      >
        {cacheMessage}
      </p>
      <div className="grid divide-y divide-table-border lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_minmax(0,0.85fr)] lg:divide-x lg:divide-y-0 [&>div>section+section]:border-t [&>div>section+section]:border-table-border [&>div>section+section]:pt-3">
        <div className="min-w-0 space-y-4 pb-4 lg:pb-0 lg:pr-5">
          <section>
            <MemoEditor label={record.label} memo={record.memo || ""} inline />
          </section>
          {(showOwnership || isLoading) && (
            <OwnershipSection
              record={displayedRecord}
              isLoading={isLoading || (isOwnerLoading && !previous)}
              canViewPortfolio={canViewPortfolio}
              cached={!!previous || !!record.stale}
            />
          )}
          <LifecycleSection record={record} now={now} isLoading={isLoading} />
          {(hasAction || onDelete || onAddToHome) && (
            <section className="space-y-2">
              <h3>{t("table.header.action")}</h3>
              <div className="flex flex-wrap items-center gap-3 [&>button]:ml-auto [&_button]:min-h-8">
                {hasAction && (
                  <ActionCell
                    record={record}
                    now={now}
                    onReminder={onReminder}
                    inDashboard
                  />
                )}
                {(onDelete || onAddToHome) && (
                  <ControlCell
                    record={record}
                    onDelete={onDelete}
                    onAddToHome={onAddToHome}
                    inDashboard
                  />
                )}
              </div>
            </section>
          )}
        </div>
        {(asset || target) && (
          <div className="min-w-0 space-y-4 py-4 lg:px-5 lg:py-0">
            {asset && (
              <MarketSection
                asset={asset}
                now={now}
                market={market}
                grace={record.status === "Grace"}
                cached={!!previous}
              />
            )}
            {target && (
              <ConfigurationSection
                target={target}
                cached={!!previous || !!record.isPlaceholder}
              />
            )}
          </div>
        )}
        <div
          className={`min-w-0 pt-4 lg:pt-0 lg:pl-5 ${asset || target ? "" : "lg:col-start-3"}`}
        >
          <Resources record={displayedRecord} />
        </div>
      </div>
    </div>
  );
}

function DashboardBody(props: DashboardProps) {
  // Share cached and in-flight quotes with the visible table row.
  const { data } = useMarketData(
    props.record,
    !props.isLoading,
    props.isOwnerLoading,
  );
  return <DashboardContent {...props} market={data} />;
}

export function NameDashboard({
  trigger,
  fallbackFocusRef,
  onClose,
  index,
  showCollectionTags = true,
  onLevelChange,
  ...props
}: DashboardProps & {
  trigger: HTMLButtonElement;
  fallbackFocusRef: RefObject<HTMLElement>;
  onClose: () => void;
  index: number;
  showCollectionTags?: boolean;
  onLevelChange?: (newLevel: number) => void;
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
      maxWidth="max-w-6xl"
      zIndex={10000}
      closeLabel={t("dashboard.close")}
      ariaLabel={t("dashboard.title", { name: `${record.label}.eth` })}
      title={
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <div className="flex min-w-0 items-center gap-2">
            <LevelMarker
              index={index}
              level={record.level}
              onLevelChange={onLevelChange}
              inDashboard
            />
            <h2 className="min-w-0 text-[22px] font-bold [overflow-wrap:anywhere]">
              {record.label}
              <span className="font-normal text-gray-400">.eth</span>
            </h2>
            <CopyButton
              value={`${record.label}.eth`}
              label={t("table.header.name")}
            />
          </div>
          {showCollectionTags && (
            <CollectionBadges label={record.label} inDashboard />
          )}
          {!isLoading && record.protocol !== "unknown" && (
            <span
              className={`text-xs ${record.protocol === "v2" ? "font-semibold text-link" : "text-gray-500"}`}
            >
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
