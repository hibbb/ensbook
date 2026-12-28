import { emptyMarketResponse } from "./marketResponses";
import "fake-indexeddb/auto";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import {
  quoteView,
  cacheId,
  marketKey,
  marketQueryOptions,
  restoreQuotes,
} from "../src/hooks/useMarketData";
import { fetchMarketPrice } from "../src/services/market/opensea";
import { readQuotes, writeQuote } from "../src/services/market/quoteCache";
import { createNameRecord } from "../src/utils/nameRecords";
import { currentAsset } from "../src/utils/ens";

const HOUR = 3_600_000;

vi.mock("../src/config/env", () => ({
  OPENSEA_API_KEY: "test",
  OPENSEA_API_BASE_URL: "https://example.invalid",
  OPENSEA_WEB_BASE_URL: "https://example.invalid",
}));

const name = {
  ...createNameRecord("alpha", "rpc"),
  protocol: "v2" as const,
  v2State: "registered" as const,
  status: "Active" as const,
  tokenId: "123",
};
const asset = currentAsset(name)!;
const key = marketKey(name.label, asset);
const id = cacheId(name, asset);
const quote = {
  currency: "ETH",
  amount: 1.25,
  exactAmount: "1.25",
  url: "https://untrusted.invalid/",
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("restores a price and confirmed empty result across clients without renewing their timestamps", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        price: { currency: "ETH", decimals: 2, value: "125" },
      }),
    )
    .mockResolvedValueOnce(emptyMarketResponse("offers", name.tokenId));
  vi.stubGlobal("fetch", fetch);
  const first = new QueryClient();
  const listing = marketQueryOptions(name, "listings", true);
  const offer = marketQueryOptions(name, "offers", true);
  await first.fetchQuery(listing);
  await first.fetchQuery(offer);
  first.clear();
  const client = new QueryClient();
  const now = Date.now();
  vi.spyOn(Date, "now").mockReturnValue(now + HOUR);
  await restoreQuotes(client, id, key, new AbortController().signal);
  expect(await client.fetchQuery(listing)).toMatchObject({
    amount: 1.25,
    exactAmount: "1.25",
    url: "https://example.invalid/ens/alpha.eth",
  });
  expect(await client.fetchQuery(offer)).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(
    client.getQueryState(listing.queryKey)?.dataUpdatedAt,
  ).toBeLessThanOrEqual(now);
  expect(
    client.getQueryState(offer.queryKey)?.dataUpdatedAt,
  ).toBeLessThanOrEqual(now);
  client.clear();
});

it("isolates contracts, labels and regenerated tokens and reconstructs trusted URLs", async () => {
  await writeQuote(id, "offers", quote, Date.now());
  const otherIds = [
    cacheId({ ...name, labelhash: "other" }, asset),
    cacheId(name, { ...asset, tokenId: "124" }),
    cacheId(name, {
      ...asset,
      contract: "0x0000000000000000000000000000000000000001",
    }),
  ];
  for (const other of otherIds)
    expect(await readQuotes(other, name.label)).toEqual([undefined, undefined]);
  expect((await readQuotes(id, name.label))[1]?.data?.url).toBe(
    "https://example.invalid/ens/alpha.eth",
  );
});

it("honors order expiry, empty TTL and maximum fallback age at the boundary", async () => {
  const now = Math.floor(Date.now() / 1000) * 1000;
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  await writeQuote(
    "ttl",
    "listings",
    { ...quote, expiresAt: now / 1000 + 10 },
    now,
  );
  await writeQuote("ttl", "offers", null, now);
  await writeQuote("age", "offers", quote, now);
  clock.mockReturnValue(now + 9999);
  expect((await readQuotes("ttl", "alpha"))[0]?.data?.amount).toBe(1.25);
  clock.mockReturnValue(now + 10000);
  expect(await readQuotes("ttl", "alpha")).toEqual([
    undefined,
    { data: null, updatedAt: now },
  ]);
  clock.mockReturnValue(now + 4 * HOUR - 1);
  expect((await readQuotes("ttl", "alpha"))[1]?.data).toBeNull();
  clock.mockReturnValue(now + 4 * HOUR);
  expect((await readQuotes("ttl", "alpha"))[1]).toBeUndefined();
  clock.mockReturnValue(now + 12 * HOUR - 1);
  expect((await readQuotes("age", "alpha"))[1]?.updatedAt).toBe(now);
  clock.mockReturnValue(now + 12 * HOUR);
  expect((await readQuotes("age", "alpha"))[1]).toBeUndefined();
});

it("ignores corrupt prices and older writes without losing the other side", async () => {
  const now = Date.now();
  await writeQuote("bad", "offers", { ...quote, exactAmount: "34" }, now);
  await writeQuote("bad", "listings", null, now);
  await writeQuote("bad", "listings", quote, now - 1);
  expect(await readQuotes("bad", "alpha")).toEqual([
    { data: null, updatedAt: now },
    undefined,
  ]);
});

it("does not overwrite a live response or restore after cancellation", async () => {
  const client = new QueryClient();
  await writeQuote("race", "offers", quote, Date.now());
  await writeQuote("race", "listings", quote, Date.now());
  const controller = new AbortController();
  const pending = restoreQuotes(client, "race", key, controller.signal);
  controller.abort();
  await pending;
  expect(client.getQueryCache().getAll()).toHaveLength(0);
  const next = restoreQuotes(client, "race", key, new AbortController().signal);
  client.setQueryData([...key, "offers"], null);
  await next;
  expect(client.getQueryData([...key, "offers"])).toBeNull();
  expect(client.getQueryData([...key, "listings"])).toMatchObject({
    amount: 1.25,
  });
  client.clear();
});

it("keeps live queries usable when the browser rejects storage", async () => {
  vi.resetModules();
  vi.stubGlobal("indexedDB", {
    open: () => {
      throw new Error("disabled");
    },
  });
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(emptyMarketResponse("offers", name.tokenId)),
  );
  const hooks = await import("../src/hooks/useMarketData");
  const client = new QueryClient();
  await expect(
    hooks.restoreQuotes(client, id, key, new AbortController().signal),
  ).rejects.toThrow("disabled");
  expect(
    await client.fetchQuery(hooks.marketQueryOptions(name, "offers", true)),
  ).toBeNull();
  client.clear();
});

it("refreshes stale prices, preserves them on failure and replaces them on confirmed absence", async () => {
  const record = { ...name, tokenId: "999" };
  const target = currentAsset(record)!;
  const cache = cacheId(record, target);
  const updatedAt = Date.now() - 2 * HOUR;
  await writeQuote(cache, "offers", quote, updatedAt);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json(
        {
          codes: ["NOT_FOUND"],
          errors: ["NFT with identifier 999 not found in collection ens"],
        },
        { status: 404 },
      ),
    )
    .mockResolvedValueOnce(emptyMarketResponse("offers", record.tokenId));
  vi.stubGlobal("fetch", fetch);
  const client = new QueryClient();
  await restoreQuotes(
    client,
    cache,
    marketKey(record.label, target),
    new AbortController().signal,
  );
  const options = marketQueryOptions(record, "offers", true);
  expect(client.getQueryData(options.queryKey)).toMatchObject({ amount: 1.25 });
  await expect(client.fetchQuery(options)).rejects.toThrow("404");
  expect((await readQuotes(cache, record.label))[1]).toMatchObject({
    updatedAt,
    data: { amount: 1.25 },
  });
  expect(await client.fetchQuery(options)).toBeNull();
  expect((await readQuotes(cache, record.label))[1]?.data).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
  client.clear();
});

it("skips unverified empty results from older IndexedDB entries", async () => {
  const now = Date.now();
  await writeQuote("legacy", "offers", quote, now);
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("ensbook-market");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const tx = db.transaction("quotes", "readwrite");
  tx.objectStore("quotes").put({
    key: "legacy:listings",
    updatedAt: now,
    discardAt: now + 4 * HOUR,
    quote: null,
  });
  db.close();
  const [listing, offer] = await readQuotes("legacy", "alpha");
  expect(listing).toBeUndefined();
  expect(offer?.data?.amount).toBe(1.25);
});

it.each([null, quote])(
  "revalidates a failed refresh after reload (%#)",
  async (previous) => {
    const record = { ...name, tokenId: previous ? "201" : "202" };
    const target = currentAsset(record)!;
    const cache = cacheId(record, target);
    const updatedAt = Date.now() - 60000;
    await writeQuote(cache, "offers", previous, updatedAt);
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response("", { status: 503 }))
      .mockResolvedValueOnce(emptyMarketResponse("offers", record.tokenId));
    vi.stubGlobal("fetch", fetch);
    const options = marketQueryOptions(record, "offers", true);
    const first = new QueryClient();
    await expect(first.fetchQuery(options)).rejects.toThrow("503");
    first.clear();
    const client = new QueryClient();
    await restoreQuotes(
      client,
      cache,
      marketKey(record.label, target),
      new AbortController().signal,
    );
    const data = client.getQueryData(options.queryKey);
    if (previous) {
      expect(data?.amount).toBe(previous.amount);
      expect(client.getQueryState(options.queryKey)?.dataUpdatedAt).toBe(
        updatedAt,
      );
      expect(
        quoteView(
          { data, dataUpdatedAt: updatedAt, isError: false, isFetching: true },
          Date.now(),
        ).quote?.needsRefresh,
      ).toBe(true);
    } else expect(data).toBeUndefined();
    expect(await client.fetchQuery(options)).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect((await readQuotes(cache, record.label))[1]?.data).toBeNull();
    client.clear();
  },
);

it("keeps the newer tab's confirmed absence when a prior request finishes late", async () => {
  const record = { ...name, tokenId: "203" };
  const cache = cacheId(record, currentAsset(record)!);
  const options = marketQueryOptions(record, "offers", true);
  const a = new QueryClient(),
    b = new QueryClient();
  let finish!: (value: Response) => void;
  const pending = new Promise<Response>((resolve) => {
    finish = resolve;
  });
  const fetch = vi
    .fn()
    .mockReturnValueOnce(pending)
    .mockResolvedValueOnce(emptyMarketResponse("offers", record.tokenId));
  vi.stubGlobal("fetch", fetch);
  const first = a.fetchQuery(options);
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce(), {
    timeout: 2500,
  });
  await b.fetchQuery(options);
  finish(
    Response.json({ price: { currency: "ETH", decimals: 2, value: "125" } }),
  );
  await first;
  expect((await readQuotes(cache, record.label))[1]?.data).toBeNull();
  a.clear();
  b.clear();
});

it("does not dispatch or persist orders for a placeholder asset", async () => {
  const record = { ...name, tokenId: "204", isPlaceholder: true };
  const fetch = vi
    .fn()
    .mockResolvedValue(emptyMarketResponse("offers", record.tokenId));
  vi.stubGlobal("fetch", fetch);
  const options = marketQueryOptions(record, "offers", true);
  expect(options.enabled).toBe(false);
  await fetchMarketPrice(record, "offers");
  expect(fetch).not.toHaveBeenCalled();
  expect(
    (await readQuotes(cacheId(record, currentAsset(record)!), record.label))[1],
  ).toBeUndefined();
});

it("does not invalidate a newer result on a late failure or keep a failed flag after recovery", async () => {
  const now = Date.now();
  await writeQuote("sequence", "offers", quote, now - 40, now - 50);
  await writeQuote("sequence", "offers", undefined, now - 30, now - 60);
  expect((await readQuotes("sequence", "alpha"))[1]?.data?.needsRefresh).toBe(
    false,
  );
  await writeQuote("sequence", "offers", undefined, now - 20, now - 25);
  expect((await readQuotes("sequence", "alpha"))[1]?.data?.needsRefresh).toBe(
    true,
  );
  await writeQuote("sequence", "offers", quote, now, now - 10);
  expect((await readQuotes("sequence", "alpha"))[1]?.data?.needsRefresh).toBe(
    false,
  );
});

it("preserves confirmed absence when a running refresh is cancelled", async () => {
  const record = { ...name, tokenId: "205" };
  const cache = cacheId(record, currentAsset(record)!);
  const updatedAt = Date.now() - 60000;
  await writeQuote(cache, "offers", null, updatedAt);
  const fetch = vi.fn(
    (_url: string, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => {
        signal!.addEventListener("abort", () => reject(signal!.reason), {
          once: true,
        });
      }),
  );
  vi.stubGlobal("fetch", fetch);
  const client = new QueryClient();
  const options = marketQueryOptions(record, "offers", true);
  const pending = client.fetchQuery(options).catch(() => undefined);
  await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce(), {
    timeout: 2500,
  });
  await client.cancelQueries({ queryKey: options.queryKey });
  await pending;
  expect((await readQuotes(cache, record.label))[1]).toEqual({
    updatedAt,
    data: null,
  });
  client.clear();
});

it("reopens the market cache after a transient failure without retrying every row", async () => {
  vi.resetModules();
  const cache = await import("../src/services/market/quoteCache");
  const open = vi.fn(() => {
    throw Error("disabled");
  });
  vi.stubGlobal("indexedDB", { open });
  const now = Date.now();
  const clock = vi.spyOn(Date, "now").mockReturnValue(now);
  await expect(cache.readQuotes("reopen", "alpha")).rejects.toThrow();
  await expect(cache.readQuotes("reopen", "alpha")).rejects.toThrow();
  expect(open).toHaveBeenCalledOnce();
  vi.unstubAllGlobals();
  clock.mockReturnValue(now + 31000);
  await cache.writeQuote("reopen", "offers", quote, Date.now());
  expect((await cache.readQuotes("reopen", "alpha"))[1]?.data?.amount).toBe(
    1.25,
  );
});

it("keeps a stale quote distinct from a failure and hides expired in-memory results", () => {
  const result = {
    data: quote,
    dataUpdatedAt: 1000,
    isError: false,
    isFetching: true,
  };
  expect(quoteView(result, 1000 + 2 * HOUR)).toMatchObject({
    quote: { needsRefresh: true },
    unavailable: false,
  });
  expect(
    quoteView(
      { ...result, isFetching: false, isError: true },
      1000 + 12 * HOUR - 1,
    ),
  ).toMatchObject({ quote: { needsRefresh: true }, unavailable: true });
  expect(quoteView(result, 1000 + 12 * HOUR).quote).toBeUndefined();
  expect(
    quoteView({ ...result, data: { ...quote, expiresAt: 10 } }, 10000).quote,
  ).toBeUndefined();
  expect(
    quoteView({ ...result, data: null }, 1000 + 4 * HOUR).quote,
  ).toBeUndefined();
  expect(
    quoteView({ ...result, data: null, isError: true }, 2000).quote,
  ).toBeUndefined();
});
