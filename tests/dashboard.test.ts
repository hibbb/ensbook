import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { expect, it, vi } from "vitest";
import { NameDashboard } from "../src/components/NameTable/NameDashboard";
import { stageEnd, timeline } from "../src/components/NameTable/timeline";
import { PREMIUM_PERIOD_DURATION } from "../src/config/constants";
import en from "../src/i18n/locales/en.json";
import zh from "../src/i18n/locales/zh.json";
import { getAvailableLookups } from "../src/utils/lookupProvider";
import { createNameRecord } from "../src/utils/nameRecords";
import type { NameRecord } from "../src/types/ensNames";

const now = 2_000_000_000;
const active: NameRecord = {
  ...createNameRecord("example", "rpc"),
  protocol: "v2",
  status: "Active",
  v2State: "registered",
  tokenId: "777",
  registeredTime: now - 86400,
  expiryTime: now + 3661,
  releaseTime: now + 3661 + 28 * 86400,
  owner: "0x1234567890123456789012345678901234567890",
  ownerPrimaryName: "morning.eth",
};
const i18n = createInstance();
await i18n.init({
  resources: { en: { translation: en }, zh: { translation: zh } },
  lng: "en",
  interpolation: { escapeValue: false },
});

function dashboard(
  record: NameRecord,
  props: Partial<ComponentProps<typeof NameDashboard>> = {},
) {
  return renderToStaticMarkup(
    createElement(
      I18nextProvider,
      { i18n },
      createElement(NameDashboard, {
        id: "details",
        record,
        now,
        isLoading: false,
        isOwnerLoading: false,
        market: {},
        ...props,
      }),
    ),
  );
}

it("renders the row snapshot, links and exact countdown without a query provider", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const html = dashboard(active);
  expect(html).toContain('colSpan="8"');
  expect(html).toContain("01:01:01");
  expect(dashboard(active, { now: now + 1 })).toContain("01:01:00");
  expect(html).toContain(active.owner);
  expect(html).toContain(active.ownerPrimaryName);
  expect(html).not.toContain("Wrapping");
  for (const item of getAvailableLookups(active)) {
    expect(html).toContain(item.getLink(active).replaceAll("&", "&amp;"));
    expect(html).toContain(item.name);
    expect(html).toContain(
      en.dashboard.sites[item.key as keyof typeof en.dashboard.sites],
    );
    expect(zh.dashboard.sites).toHaveProperty(item.key);
  }
  expect(fetch).not.toHaveBeenCalled();
});

it.each(["wrapped", "unwrapped", "unknown"] as const)(
  "uses V1 %s state and the confirmed grace deadline",
  (v1WrapperState) => {
    const record: NameRecord = {
      ...active,
      protocol: "v1",
      status: "Grace",
      v2State: "reserved",
      v1WrapperState,
      expiryTime: now - 100,
      releaseTime: now + 86402,
    };
    const html = dashboard(record);
    expect(html).toContain("Holder at expiry");
    expect(html).toContain("1d 00:00:02");
    expect(html).toContain(
      v1WrapperState === "unknown" ? "Unknown" : en.dashboard[v1WrapperState],
    );
    expect(html.includes("Renew required before trade")).toBe(
      v1WrapperState !== "unknown",
    );
    expect(html).not.toContain("ETH.LIMO");
  },
);

it("keeps loading, missing, failed and outdated orders distinct", () => {
  const pending = dashboard(active, { market: { listingLoading: true } });
  expect(pending).toContain("Loading...");
  expect(pending).not.toContain("No offer");
  const empty = dashboard(active, { market: { listing: null, offer: null } });
  expect(empty).toContain("No Listing");
  expect(empty).toContain("No offer");
  const failed = dashboard(active, {
    market: {
      listingUnavailable: true,
      offerUnavailable: true,
      offer: { amount: 1.234567, currency: "WETH", url: "https://opensea.io/" },
    },
  });
  expect(failed).toContain("Listing unavailable");
  expect(failed).toContain("1.234567 WETH");
  expect(failed).toContain(en.dashboard.outdated);
  expect(dashboard({ ...active, stale: true })).not.toContain("Lowest listing");
});

it("does not expose a former owner or old orders outside active and grace", () => {
  for (const status of [
    "Available",
    "Released",
    "Premium",
    "Unknown",
  ] as const) {
    const html = dashboard({ ...active, status, releaseTime: now - 86400 });
    expect(html).not.toContain(active.owner);
    expect(html).not.toContain("Lowest listing");
    expect(html.includes("≈$49,999,952.32")).toBe(status === "Premium");
  }
});

it("avoids invalid dates and fabricated deadlines when data is incomplete", () => {
  const unknown = createNameRecord("sample");
  expect(dashboard(unknown, { isLoading: true })).not.toContain(
    en.table.cell.unknown_status,
  );
  expect(dashboard(unknown)).toContain(en.table.cell.unknown_status);
  const premium = { ...active, status: "Premium" as const, releaseTime: now };
  expect(stageEnd(premium)).toBe(now + PREMIUM_PERIOD_DURATION);
  const invalid = {
    ...premium,
    registeredTime: Infinity,
    expiryTime: NaN,
    releaseTime: Number.MAX_SAFE_INTEGER,
  };
  expect(timeline(invalid, now)).toEqual([{ key: "current_time", time: now }]);
  expect(dashboard(invalid)).not.toContain("Time left in stage");
});
