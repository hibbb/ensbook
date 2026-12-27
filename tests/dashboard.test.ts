import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createInstance } from "i18next";
import { I18nextProvider } from "react-i18next";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { DashboardContent } from "../src/components/NameTable/NameDashboard";
import { stageEnd, timeline } from "../src/components/NameTable/timeline";
import { PREMIUM_PERIOD_DURATION } from "../src/config/constants";
import en from "../src/i18n/locales/en.json";
import zh from "../src/i18n/locales/zh.json";
import { getAvailableLookups } from "../src/utils/lookupProvider";
import { createNameRecord } from "../src/utils/nameRecords";
import {
  dashboardAddressOptions,
  dashboardTarget,
} from "../src/hooks/useDashboardAddresses";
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
  props: Partial<ComponentProps<typeof DashboardContent>> = {},
  queryClient = new QueryClient(),
) {
  const content = createElement(
    I18nextProvider,
    { i18n },
    createElement(DashboardContent, {
      record,
      now,
      isLoading: false,
      isOwnerLoading: false,
      market: {},
      ...props,
    }),
  );
  return renderToStaticMarkup(
    createElement(QueryClientProvider, { client: queryClient }, content),
  );
}

it("renders custom V2 pointers with copy and explorer actions and distinguishes absent direct resolvers", () => {
  const record = { ...active, blockNumber: "25000000" };
  const target = dashboardTarget(record, now)!;
  const client = new QueryClient();
  const address = "0x1111111111111111111111111111111111111111";
  const set = (classification: "custom" | "unverified" | "standard") =>
    client.setQueryData(
      dashboardAddressOptions(target, "subregistry").queryKey,
      { address, classification, blockNumber: target.blockNumber },
    );
  client.setQueryData(dashboardAddressOptions(target, "v2Resolver").queryKey, {
    address: null,
    blockNumber: target.blockNumber,
  });
  try {
    set("custom");
    const html = dashboard(record, {}, client);
    expect(html).toContain(en.dashboard.no_direct_resolver);
    expect(html).toContain(en.dashboard.contract_type.custom);
    expect(html).toContain(`https://etherscan.io/address/${address}`);
    expect(html).toContain(`Copy V2 subregistry ${address}`);
    set("unverified");
    const unverified = dashboard(record, {}, client);
    expect(unverified).toContain(en.dashboard.contract_type.unverified);
    expect(unverified).toContain("Retry V2 subregistry");
    expect(unverified).not.toContain(en.dashboard.contract_type.custom);
    set("standard");
    const standard = dashboard(record, {}, client);
    expect(standard).toContain(en.dashboard.contract_type.standard);
    expect(standard).toContain(`https://etherscan.io/address/${address}`);
    expect(standard).toContain("0x1111...1111");
    expect(standard).not.toContain("Block #");
  } finally {
    client.clear();
  }
});

it("renders the row snapshot, links and exact countdown without network requests", () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const html = dashboard(active);
  expect(html).not.toContain("<tr");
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

it.each([
  ["Active", "v2", true, true, true],
  ["Grace", "v1", true, true, true],
  ["Grace", "v2", false, true, true],
  ["Grace", "unknown", true, true, false],
  ["Premium", "v2", false, false, false],
  ["Released", "v1", false, false, false],
  ["Available", "unknown", false, false, false],
  ["Unknown", "unknown", true, true, false],
] as const)(
  "selects website links for %s %s",
  (status, protocol, limo, web3bio, nft) => {
    const record = {
      ...active,
      status,
      protocol,
      v1WrapperState: "unwrapped" as const,
    };
    const keys = getAvailableLookups(record).map(({ key }) => key);
    expect(keys).toEqual(
      expect.arrayContaining(["ENSApp", "ENSExplorer", "Grails", "DNSRelated"]),
    );
    expect(keys.includes("LinkETH")).toBe(limo);
    expect(keys.includes("Web3bio")).toBe(web3bio);
    expect(keys.includes("EtherScan")).toBe(nft);
    const openSea = getAvailableLookups(record).find(
      (item) => item.key === "Opensea",
    );
    expect(openSea?.getLink(record)).toBe(
      status === "Available" ? undefined : "https://opensea.io/ens/example.eth",
    );
  },
);

it("prefers verified primary names while keeping address links and address copy targets", () => {
  const client = new QueryClient();
  const record = { ...active, blockNumber: "25000000" };
  const target = dashboardTarget(record, now)!;
  const maker = "0x1111111111111111111111111111111111111111";
  const resolver = "0x2222222222222222222222222222222222222222";
  client.setQueryData(["owner-primary-name", 1, maker], "maker.eth");
  client.setQueryData(["owner-primary-name", 1, resolver], null);
  client.setQueryData(dashboardAddressOptions(target, "v2Resolver").queryKey, {
    address: resolver,
    blockNumber: target.blockNumber,
  });
  client.setQueryData(dashboardAddressOptions(target, "ethAddress").queryKey, {
    address: maker,
    blockNumber: target.blockNumber,
  });
  try {
    const html = dashboard(
      record,
      {
        market: {
          offer: {
            amount: 1,
            currency: "WETH",
            url: "https://opensea.io/",
            maker,
          },
        },
      },
      client,
    );
    expect(html).toContain(">maker.eth</a>");
    expect(html).toContain(">morning.eth</a>");
    expect(html).toContain(">0x2222...2222</a>");
    expect(html).toContain(">0x1111...1111</a>");
    expect(html).toContain(`href="https://etherscan.io/address/${maker}"`);
    expect(html).toContain(`Copy Offer from ${maker}`);
    expect(html).toContain(`Copy Resolved ETH address ${maker}`);
  } finally {
    client.clear();
  }
});

it("keeps cached V1 details during verification and replaces them when the owner changes", () => {
  const previous: NameRecord = {
    ...active,
    protocol: "v1",
    v1WrapperState: "unwrapped",
    blockNumber: "24999999",
  };
  const current: NameRecord = {
    ...previous,
    owner: null,
    ownerPrimaryName: undefined,
    v1WrapperState: "unknown",
    blockNumber: "25000000",
    previousOwnership: {
      owner: previous.owner!,
      primaryName: previous.ownerPrimaryName,
      v1WrapperState: "unwrapped",
      blockNumber: previous.blockNumber!,
    },
  };
  const client = new QueryClient();
  const target = dashboardTarget(previous, now)!;
  const resolver = "0x1111111111111111111111111111111111111111";
  client.setQueryData(dashboardAddressOptions(target, "resolver").queryKey, {
    address: resolver,
    blockNumber: target.blockNumber,
  });
  try {
    const cached = dashboard(current, { isOwnerLoading: true }, client);
    expect(cached).toContain(en.dashboard.cached_details);
    expect(cached).toContain(previous.ownerPrimaryName);
    expect(cached).toContain(resolver);
    expect(cached).toContain(en.dashboard.listing);

    const updated = dashboard(
      {
        ...current,
        previousOwnership: undefined,
        owner: "0x9999999999999999999999999999999999999999",
        v1WrapperState: "unwrapped",
      },
      {},
      client,
    );
    expect(updated).not.toContain(en.dashboard.cached_details);
    expect(updated).not.toContain(previous.owner);
    expect(updated).not.toContain(resolver);
    expect(updated).toContain("0x9999...9999");
  } finally {
    client.clear();
  }
});

it("includes row actions and the saved memo in the dashboard", () => {
  const html = dashboard(
    { ...active, memo: "Watch closely\nFollow the next renewal" },
    { onReminder: vi.fn(), onDelete: vi.fn() },
  );
  expect(html).toContain("Watch closely\nFollow the next renewal");
  expect(html).toContain("Edit Memo");
  expect(html).toContain("https://app.ens.domains/renew/example.eth");
  expect(html).toContain("Set Reminder");
  expect(html).toContain("Delete example.eth");

  const unregistered = dashboard(
    { ...active, status: "Available", registrationEligibility: "eligible" },
    { onAddToHome: vi.fn() },
  );
  expect(unregistered).toContain(
    "https://app.ens.domains/register/example.eth",
  );
  expect(unregistered).toContain("Add example.eth to Home");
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
    expect(html).toContain("ETH.LIMO");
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
  expect(failed).toContain('1.234567 <span class="whitespace-nowrap">WETH');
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

it("marks cached configuration fields individually and restores copy only after confirmation", () => {
  const client = new QueryClient();
  const record = { ...active, blockNumber: "25000001" };
  const target = dashboardTarget(record, now)!;
  const old = "0x1111111111111111111111111111111111111111";
  const current = "0x2222222222222222222222222222222222222222";
  const eth = dashboardAddressOptions(target, "ethAddress").queryKey;
  const resolver = dashboardAddressOptions(target, "v2Resolver").queryKey;
  const registry = dashboardAddressOptions(target, "subregistry").queryKey;
  try {
    client.setQueryData(eth, { address: old, blockNumber: "25000000" });
    client.setQueryData(resolver, {
      address: current,
      blockNumber: target.blockNumber,
    });
    client.setQueryData(registry, { address: null, blockNumber: "25000000" });
    const cached = dashboard(record, {}, client);
    expect(cached).toContain(old);
    expect(cached).not.toContain(`Copy Resolved ETH address ${old}`);
    expect(cached).toContain(`Copy V2 resolver contract ${current}`);
    expect(cached.split(en.dashboard.cached_value)).toHaveLength(3);
    client.setQueryData(eth, {
      address: current,
      blockNumber: target.blockNumber,
    });
    client.setQueryData(registry, {
      address: null,
      blockNumber: target.blockNumber,
    });
    const refreshed = dashboard(record, {}, client);
    expect(refreshed).not.toContain(old);
    expect(refreshed).not.toContain(en.dashboard.cached_value);
    expect(refreshed).toContain(`Copy Resolved ETH address ${current}`);
    expect(
      dashboard({ ...record, isPlaceholder: true }, {}, client),
    ).not.toContain(`Copy Resolved ETH address ${current}`);
  } finally {
    client.clear();
  }
});
