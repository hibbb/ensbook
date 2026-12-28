import { emptyMarketResponse } from "./marketResponses";
import { expect, it, vi } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { zeroAddress } from "viem";
import {
  groupDeletionTargets,
  pageAfterCountChange,
  processNameRecords,
  restoreFilterConfig,
} from "../src/components/NameTable/utils";
import {
  createNameRecord,
  collectSnapshot,
  retainFailedSnapshots,
  accountHoldings,
  enrichHistory,
  previousNameOwnership,
} from "../src/utils/nameRecords";
import { parseAndClassifyInputs } from "../src/utils/parseInputs";
import { ensActionUrl, currentAsset } from "../src/utils/ens";
import { MAINNET_CONTRACTS } from "../src/config/contracts";
import { ITEMS_PER_PAGE } from "../src/config/constants";
import {
  fetchNameRecordsRPC,
  fetchNameOwnersRPC,
} from "../src/services/rpc/fetchNameRecords";
import { fetchNameHistory } from "../src/services/graph/fetchNameRecords";
import { generateICS, generateGoogleCalendarUrl } from "../src/utils/calendar";
import { displayNumber } from "../src/utils/format";
import { copyText } from "../src/utils/copyText";
import type { NameRecord } from "../src/types/ensNames";
import type { TFunction } from "i18next";

it("keeps the page for a row deletion and clamps it when the last page disappears", () => {
  const rows = Array.from({ length: 2 * ITEMS_PER_PAGE }, (_, i) => ({
    label: String(i),
  }));
  const firstPage = rows.slice(0, ITEMS_PER_PAGE);
  expect(pageAfterCountChange(2, rows, ["removed"])).toBe(2);
  expect(pageAfterCountChange(3, rows, ["removed"])).toBe(2);
  expect(pageAfterCountChange(2, firstPage, ["removed"])).toBe(1);
  expect(pageAfterCountChange(1, [], ["removed"])).toBe(1);
});

it("resets pagination for a batch or an unrelated count change", () => {
  const rows = Array.from({ length: ITEMS_PER_PAGE + 1 }, (_, i) => ({
    label: String(i),
  }));
  expect(pageAfterCountChange(2, rows, [])).toBe(1);
  expect(pageAfterCountChange(2, rows, ["0"])).toBe(1);
});

const mock = vi.hoisted(() => ({
  rpc: vi.fn(),
  graph: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock("../src/utils/client", () => ({
  publicClient: {
    getBlock: async () => ({ number: 7n, timestamp: 2_000_000_000n }),
    multicall: mock.rpc,
  },
}));
vi.mock("../src/services/graph/client", () => ({ queryData: mock.graph }));
vi.mock("../src/config/env", () => ({
  OPENSEA_API_KEY: "test",
  OPENSEA_API_BASE_URL: "https://example.invalid",
  OPENSEA_WEB_BASE_URL: "https://example.invalid",
}));
vi.mock("../src/i18n/config", () => ({ default: { t: (key: string) => key } }));
vi.mock("react-hot-toast", () => ({
  default: Object.assign(vi.fn(), { success: mock.success, error: mock.error }),
}));

const record = (label: string, fields: Partial<NameRecord> = {}) => ({
  ...createNameRecord(label, "rpc"),
  status: "Active" as const,
  protocol: "v1" as const,
  ...fields,
});

it.each(["Active", "Grace"] as const)(
  "queries the current V2 token for a %s name through the RPC and market services",
  async (status) => {
    vi.resetModules();
    const { fetchMarketPrice } = await import("../src/services/market/opensea");
    const identity = createNameRecord("gains");
    const tokenId = (BigInt(identity.labelhash) & ~((1n << 32n) - 1n)) | 5n;
    mock.rpc.mockResolvedValueOnce([
      {
        status: "success",
        result: {
          status: status === "Active" ? 2 : 0,
          expiry: status === "Active" ? 2_000_100_000n : 1_999_999_000n,
          latestOwner: "0x0000000000000000000000000000000000000001",
          tokenId,
        },
      },
      { status: "success", result: 0n },
    ]);
    const [name] = await fetchNameRecordsRPC(["gains"]);
    expect(name).toMatchObject({
      protocol: "v2",
      status,
      tokenId: tokenId.toString(),
    });
    expect(name.owner).toBe("0x0000000000000000000000000000000000000001");
    const asset = currentAsset(name)!;
    expect(asset).toEqual({
      contract: MAINNET_CONTRACTS.ENS_V2_ETH_REGISTRY,
      tokenId: tokenId.toString(),
    });
    const fetch = vi.fn(async () =>
      Response.json({
        asset: { contract: asset.contract, identifier: asset.tokenId },
        price_per_item: {
          currency: "WETH",
          decimals: 18,
          value: "35000000000000000",
        },
      }),
    );
    vi.stubGlobal("fetch", fetch);
    expect(await fetchMarketPrice(name, "offers")).toMatchObject({
      amount: 0.035,
      url: "https://example.invalid/ens/gains.eth",
    });
    expect(fetch.mock.calls).toHaveLength(1);
    expect(vi.mocked(globalThis.fetch)).toHaveBeenCalledWith(
      expect.stringContaining(
        `/offers/collection/ens/nfts/${tokenId}/best?contract_address=${asset.contract}`,
      ),
      expect.any(Object),
    );
  },
);

const graceHolder = "0x0000000000000000000000000000000000000001";
const graceRecord = () =>
  record("alpha", {
    status: "Grace",
    blockNumber: "100",
    expiryTime: 1_999_999_000,
    releaseTime: 1_999_999_000 + 90 * 86400,
  });

it("reads a wrapped V1 grace holder when Registrar.ownerOf reverts", async () => {
  const name = graceRecord();
  mock.rpc.mockResolvedValueOnce([
    { status: "failure" },
    { status: "success", result: [graceHolder, 0, BigInt(name.releaseTime)] },
  ]);
  expect(await fetchNameOwnersRPC([name])).toEqual([
    {
      label: name.label,
      blockNumber: "100",
      status: name.status,
      expiryTime: name.expiryTime,
      owner: graceHolder,
      wrapped: true,
      v1WrapperState: "wrapped",
    },
  ]);
  expect(mock.rpc).toHaveBeenLastCalledWith(
    expect.objectContaining({ blockNumber: 100n }),
  );
});

it.each([0n, 1_999_999_000n])(
  "rejects stale or missing wrapper expiry %s",
  async (expiry) => {
    mock.rpc.mockResolvedValueOnce([
      { status: "failure" },
      { status: "success", result: [graceHolder, 0, expiry] },
    ]);
    expect((await fetchNameOwnersRPC([graceRecord()]))[0].owner).toBeNull();
  },
);

it.each([false, true])(
  "preserves active V1 ownership (wrapped: %s)",
  async (wrapped) => {
    mock.rpc.mockResolvedValueOnce([
      {
        status: "success",
        result: wrapped ? MAINNET_CONTRACTS.ENS_NAME_WRAPPER : graceHolder,
      },
      {
        status: "success",
        result: [wrapped ? graceHolder : zeroAddress, 0, 0n],
      },
    ]);
    const [owner] = await fetchNameOwnersRPC([
      record("alpha", { blockNumber: "100" }),
    ]);
    expect(owner).toMatchObject({ owner: graceHolder, wrapped });
  },
);

it("only fills unwrapped V1 grace ownership from a matching index that reached expiry", async () => {
  const name = graceRecord();
  mock.graph.mockResolvedValueOnce({
    _meta: {
      block: { number: 99, timestamp: name.expiryTime },
      hasIndexingErrors: false,
    },
    registrations: [
      {
        labelName: "alpha",
        expiryDate: String(name.expiryTime),
        registrationDate: "500",
        registrant: { id: graceHolder },
      },
    ],
    ensv2NameSlots: [],
  });
  const history = (
    await fetchNameHistory(["alpha"], new AbortController().signal)
  ).get("alpha")!;
  expect(enrichHistory(name, history)).toMatchObject({
    owner: graceHolder,
    wrapped: false,
    v1WrapperState: "unwrapped",
    registeredTime: 500,
  });
  for (const invalid of [
    { expiryTime: name.expiryTime - 1 },
    { indexedTimestamp: name.expiryTime - 1 },
    { indexedTimestamp: 0 },
    { indexedBlock: 101 },
    { indexedBlock: undefined },
    { registrant: undefined },
    { registrant: "unknown" },
    { registrant: zeroAddress },
    { registrant: MAINNET_CONTRACTS.ENS_NAME_WRAPPER },
  ]) {
    expect(
      enrichHistory(name, { v1: { ...history.v1!, ...invalid } }).owner,
    ).toBeNull();
  }
  for (const invalid of [
    { status: "Active" as const },
    { status: "Premium" as const },
    { status: "Released" as const },
    { status: "Unknown" as const },
    { protocol: "v2" as const },
    { stale: true },
    { blockNumber: undefined },
    { blockNumber: "unknown" },
    { v1WrapperState: "wrapped" as const },
  ]) {
    expect(enrichHistory({ ...name, ...invalid }, history).owner).toBeNull();
  }
  const chainOwner = "0x0000000000000000000000000000000000000002";
  expect(enrichHistory({ ...name, owner: chainOwner }, history).owner).toBe(
    chainOwner,
  );
  expect(enrichHistory(name).owner).toBeNull();
});

it("does not trust ownership from an index with errors or missing metadata", async () => {
  const name = graceRecord();
  for (const metadata of [
    undefined,
    {
      block: { number: 99, timestamp: name.expiryTime },
      hasIndexingErrors: true,
    },
  ]) {
    mock.graph.mockResolvedValueOnce({
      _meta: metadata,
      registrations: [
        {
          labelName: "alpha",
          expiryDate: String(name.expiryTime),
          registrationDate: "500",
          registrant: { id: graceHolder },
        },
      ],
      ensv2NameSlots: [],
    });
    const history = (
      await fetchNameHistory(["alpha"], new AbortController().signal)
    ).get("alpha");
    expect(enrichHistory(name, history).owner).toBeNull();
  }
});

it.each(["Premium", "Released"] as const)(
  "clears V2 holders after grace (%s)",
  async (status) => {
    const expiry =
      status === "Premium"
        ? 2_000_000_000 - 28 * 86400
        : 2_000_000_000 - 60 * 86400;
    mock.rpc.mockResolvedValueOnce([
      {
        status: "success",
        result: {
          status: 0,
          expiry: BigInt(expiry),
          latestOwner: graceHolder,
          tokenId: 1n,
        },
      },
      { status: "success", result: 0n },
    ]);
    const [name] = await fetchNameRecordsRPC(["alpha"]);
    expect(name.status).toBe(status);
    expect(name.owner).toBeNull();
  },
);

it.each(["Premium", "Released", "Available", "Unknown"] as const)(
  "skips V2 market requests for a %s name",
  async (status) => {
    vi.resetModules();
    const { fetchMarketPrice } = await import("../src/services/market/opensea");
    const name = record("alpha", {
      protocol: "v2",
      v2State: "absent",
      tokenId: "123",
      status,
    });
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(currentAsset(name)).toBeNull();
    expect(await fetchMarketPrice(name, "offers")).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  },
);

it("keeps stale or incomplete V2 identities out of market requests", () => {
  const name = record("alpha", {
    protocol: "v2",
    v2State: "registered",
    tokenId: "123",
  });
  expect(currentAsset({ ...name, stale: true })).toBeNull();
  expect(currentAsset({ ...name, tokenId: undefined })).toBeNull();
  expect(currentAsset({ ...name, tokenId: "unknown" })).toBeNull();
  expect(currentAsset({ ...name, v2State: "unknown" })).toBeNull();
  expect(currentAsset({ ...name, v2State: "reserved" })).toBeNull();
});

it("uses the displayed rows for both the deletion count and its exact labels", () => {
  const v2 = record("first", { protocol: "v2" });
  const rows = [
    v2,
    record("second"),
    record("third", { protocol: "v2", status: "Grace" }),
    record("stale", { protocol: "v2", stale: true }),
    createNameRecord("waiting"),
  ];
  const visible = processNameRecords(
    rows,
    { field: null, direction: null },
    restoreFilterConfig({ protocolType: "v2" }),
  );
  const groups = groupDeletionTargets(visible);
  expect(groups.status.get("Active")).toEqual(["first"]);
  expect(groups.protocol.get("v2")).toEqual(["first", "third"]);
  expect(groups.protocol.has("v1")).toBe(false);
  expect(groups.length.get(5)).toEqual(["first", "third", "stale"]);
});

it("groups deletion targets by protocol independently of V1 wrapper state", () => {
  const rows = [
    record("wrapped", { v1WrapperState: "wrapped", wrapped: true }),
    record("unwrapped", { v1WrapperState: "unwrapped" }),
    record("unresolvedwrapper"),
    record("v2", { protocol: "v2", v1WrapperState: "wrapped", wrapped: true }),
    record("unregistered", { protocol: "unknown", status: "Available" }),
    record("stalev1", { stale: true }),
    record("stalev2", { protocol: "v2", stale: true }),
    record("staleunknown", { protocol: "unknown", stale: true }),
    createNameRecord("pending"),
  ];
  const groups = groupDeletionTargets(rows);
  expect([...groups.protocol.entries()]).toEqual([
    ["v1", ["wrapped", "unwrapped", "unresolvedwrapper"]],
    ["v2", ["v2"]],
    ["unknown", ["unregistered"]],
  ]);
  expect(groupDeletionTargets([]).protocol.size).toBe(0);
});

it.each(["v1", "v2", "unknown"] as const)(
  "limits %s deletion to rows that pass the current combined filters",
  (protocol) => {
    const rows = [
      record("included", { protocol, memo: "keep visible", level: 1 }),
      record("withoutmemo", { protocol, level: 1 }),
      record("wronglevel", { protocol, memo: "hidden", level: 2 }),
      record("otherprotocol", {
        protocol: protocol === "v1" ? "v2" : "v1",
        memo: "hidden",
        level: 1,
      }),
    ];
    const visible = processNameRecords(
      rows,
      { field: "label", direction: "desc" },
      restoreFilterConfig({
        protocolType: protocol,
        memoFilter: "with_memo",
        levelList: [1],
      }),
    );
    expect([...groupDeletionTargets(visible).protocol.entries()]).toEqual([
      [protocol, ["included"]],
    ]);
  },
);

it("normalizes before counting Unicode code points and checking registration eligibility", async () => {
  expect(
    parseAndClassifyInputs("ab\u200b,😀😀,@😀😀,😀😀😀.eth").pureLabels,
  ).toEqual(["😀😀😀"]);
  expect(createNameRecord("😀😀😀").length).toBe(3);
  mock.rpc.mockResolvedValueOnce([
    {
      status: "success",
      result: { status: 0, expiry: 0n, latestOwner: zeroAddress },
    },
    { status: "success", result: 0n },
  ]);
  const [short] = await fetchNameRecordsRPC(["ab"]);
  expect(short.registrationEligibility).toBe("ineligible");
  expect(ensActionUrl(short)).toBeNull();
});

it("retains only the failed row at its original block and accepts successful updates", async () => {
  const prior = record("alpha", { blockNumber: "6", expiryTime: 2000010000 });
  mock.rpc.mockResolvedValueOnce([
    { status: "failure" },
    { status: "success", result: 0n },
    {
      status: "success",
      result: { status: 0, expiry: 0n, latestOwner: zeroAddress },
    },
    { status: "success", result: 0n },
  ]);
  const current = await fetchNameRecordsRPC(["alpha", "bravo"]);
  const [alpha, bravo] = retainFailedSnapshots(current, [prior], new Map());
  expect(alpha).toMatchObject({
    status: "Active",
    expiryTime: prior.expiryTime,
    blockNumber: "6",
    stale: true,
  });
  expect(ensActionUrl(alpha)).toBeNull();
  expect(bravo).toMatchObject({
    status: "Available",
    blockNumber: "7",
    registrationEligibility: "eligible",
  });
});

it("reuses the latest confirmed block even when another page refreshed more recently", () => {
  const snapshots = new Map<string, NameRecord>();
  const confirmed = record("alpha", { blockNumber: "20" });
  collectSnapshot(snapshots, confirmed);
  collectSnapshot(
    snapshots,
    record("alpha", { blockNumber: "9", status: "Grace" }),
  );
  collectSnapshot(
    snapshots,
    record("alpha", { blockNumber: "21", status: "Unknown", stale: true }),
  );
  expect(snapshots.get("alpha")).toEqual(confirmed);
});

it("retains the previous owner only as a display fallback for the same V1 registration", () => {
  const current = graceRecord();
  const previous = {
    label: current.label,
    blockNumber: "99",
    status: current.status,
    expiryTime: current.expiryTime,
    owner: graceHolder,
    wrapped: true,
    v1WrapperState: "wrapped" as const,
  };
  expect(previousNameOwnership(current, previous)).toEqual({
    owner: graceHolder,
    blockNumber: "99",
    v1WrapperState: "wrapped",
  });
  expect(current.owner).toBeNull();
  expect(currentAsset(current)).toBeNull();
  for (const record of [
    { ...current, owner: "0xnewowner" },
    { ...current, expiryTime: current.expiryTime + 1 },
    { ...current, status: "Released" as const },
    { ...current, protocol: "v2" as const },
    { ...current, stale: true },
    { ...current, blockNumber: "98" },
  ]) {
    expect(previousNameOwnership(record, previous)).toBeUndefined();
  }
  expect(
    previousNameOwnership(current, { ...previous, owner: null }),
  ).toBeUndefined();
});

it("a failed history refresh leaves the last successful query intact", async () => {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const query = {
    queryKey: ["history"],
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchNameHistory(["alpha"], signal),
  };
  mock.graph.mockResolvedValueOnce({
    registrations: [
      { labelName: "alpha", expiryDate: "900", registrationDate: "500" },
    ],
    ensv2NameSlots: [],
  });
  const previous = await cache.fetchQuery(query);
  mock.graph.mockRejectedValueOnce(new Error("timeout"));
  await expect(cache.fetchQuery(query)).rejects.toThrow("timeout");
  expect(cache.getQueryData(query.queryKey)).toEqual(previous);
  cache.clear();
});

it("excludes a confirmed transfer or release and keeps a pending or grace holding", () => {
  const rows = [
    record("sold", { owner: "0xother" }),
    record("mine", { owner: "0xabc" }),
    record("grace", { status: "Grace" }),
    createNameRecord("pending"),
    record("lapsed", { status: "Released" }),
  ];
  expect(accountHoldings(rows, "0xAbC").map((r) => r.label)).toEqual([
    "mine",
    "grace",
    "pending",
  ]);
});

it("keeps a valid bid visible when the listing is rate limited", async () => {
  vi.resetModules();
  const { fetchMarketPrice } = await import("../src/services/market/opensea");
  const fetch = vi.fn(async (url: string) =>
    url.includes("/listings/")
      ? new Response("", { status: 429 })
      : Response.json({
          price: { currency: "WETH", decimals: 18, value: "400000000000000" },
        }),
  );
  vi.stubGlobal("fetch", fetch);
  const name = record("alpha", { v1WrapperState: "unwrapped" });
  const listing = fetchMarketPrice(name, "listings").catch((error) => error);
  const offer = await fetchMarketPrice(name, "offers");
  expect(await listing).toBeInstanceOf(Error);
  expect(offer?.amount).toBe(0.0004);
  expect(displayNumber(offer!.amount)).toBe("0.0004");
});

it("distinguishes confirmed empty markets from unavailable ones", async () => {
  vi.resetModules();
  const { fetchMarketPrice } = await import("../src/services/market/opensea");
  const name = record("alpha", { v1WrapperState: "unwrapped" });
  const id = currentAsset(name)!.tokenId;
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(emptyMarketResponse("listings", id))
      .mockResolvedValueOnce(new Response("", { status: 404 })),
  );
  expect(await fetchMarketPrice(name, "listings")).toBeNull();
  await expect(fetchMarketPrice(name, "listings")).rejects.toThrow("404");
});

it("uses the grace deadline for calendar exports and keeps ICS alarm offsets", () => {
  const deadline = Date.UTC(2030, 0, 1) / 1000;
  const ics = generateICS("alpha.eth", deadline, [1, 0], true);
  expect(ics).toContain("DTSTART:20300101T000000Z");
  expect(ics).toContain("TRIGGER:-P1D");
  expect(ics).toContain("TRIGGER:PT0S");
  expect(ics).toContain("calendar.grace_description");
  expect(generateGoogleCalendarUrl("alpha.eth", deadline, true)).toContain(
    "20300101T000000Z",
  );
});

it("reports clipboard rejection without showing success", async () => {
  vi.stubGlobal("navigator", {
    clipboard: { writeText: vi.fn().mockRejectedValue(new Error("denied")) },
  });
  expect(
    await copyText("0xabc", "Address", ((key: string) => key) as TFunction),
  ).toBe(false);
  expect(mock.error).toHaveBeenCalledWith("common.copy_failed");
  expect(mock.success).not.toHaveBeenCalled();
});

it("keeps valid emoji joiners and skips malformed input without losing other names", () => {
  const emoji = "👩‍💻👩‍💻👩‍💻";
  expect(parseAndClassifyInputs(emoji).pureLabels).toEqual([emoji]);
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  try {
    expect(
      parseAndClassifyInputs("alpha,broken\u200dname,bravo").pureLabels,
    ).toEqual(["alpha", "bravo"]);
  } finally {
    log.mockRestore();
  }
});

it.each(["Available", "Released", "Premium"] as const)(
  "does not reuse %s as a current registration result after a partial RPC failure",
  async (status) => {
    const prior = record("alpha", {
      blockNumber: "6",
      status,
      v2State: "absent",
      registrationEligibility: "eligible",
    });
    mock.rpc.mockResolvedValueOnce([
      { status: "failure" },
      { status: "success", result: 0n },
      {
        status: "success",
        result: { status: 0, expiry: 0n, latestOwner: zeroAddress },
      },
      { status: "success", result: 0n },
    ]);
    const current = await fetchNameRecordsRPC(["alpha", "bravo"]);
    const [failed, fresh] = retainFailedSnapshots(current, [prior], new Map());
    const history = { v1: { registeredTime: 1, expiryTime: 2 } };
    const row = enrichHistory(failed, history);
    expect(row).toMatchObject({
      status: "Unknown",
      registrationEligibility: "unknown",
      stale: true,
    });
    expect(ensActionUrl(row)).toBeNull();
    expect(prior.status).toBe(status);
    const sort = { field: null, direction: null };
    for (const filter of [
      restoreFilterConfig({ statusList: ["Available", "Released", "Premium"] }),
      restoreFilterConfig({ actionType: "register" }),
    ]) {
      expect(processNameRecords([row, fresh], sort, filter)).toEqual([fresh]);
    }
    const [recovered] = retainFailedSnapshots(
      [{ ...prior, blockNumber: "8" }],
      [failed],
      new Map(),
    );
    expect(ensActionUrl(recovered)).toBe(
      "https://app.ens.domains/register/alpha.eth",
    );
  },
);

it("displays provisional owners but excludes them from all owner-filtered deletion groups", () => {
  const owner = graceHolder;
  const pending = record("pending", {
    blockNumber: "8",
    previousOwnership: { owner, blockNumber: "7", v1WrapperState: "wrapped" },
  });
  const fresh = record("fresh", { owner, blockNumber: "8", protocol: "v2" });
  const stale = record("stale", { owner, blockNumber: "7", stale: true });
  const filter = restoreFilterConfig({ ownerList: [owner] });
  const sort = { field: null, direction: null };
  const visible = processNameRecords([fresh, pending, stale], sort, filter);
  expect(visible).toEqual([fresh, pending, stale]);
  const groups = groupDeletionTargets(visible, filter.ownerList);
  expect([...groups.protocol]).toEqual([["v2", ["fresh"]]]);
  expect([...groups.status]).toEqual([["Active", ["fresh"]]]);
  expect([...groups.length]).toEqual([[5, ["fresh"]]]);
  expect(groupDeletionTargets(visible, []).protocol.get("v1")).toEqual([
    "pending",
  ]);
  const confirmed = { ...pending, owner, previousOwnership: undefined };
  expect(
    groupDeletionTargets([confirmed], filter.ownerList).protocol.get("v1"),
  ).toEqual(["pending"]);
  const transferred = {
    ...confirmed,
    owner: "0x0000000000000000000000000000000000000002",
  };
  expect(
    groupDeletionTargets([transferred], filter.ownerList).length.size,
  ).toBe(0);
});
