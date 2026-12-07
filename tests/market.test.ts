import { afterEach, expect, it, vi } from "vitest";
import {
  QueryClient,
  QueryObserver,
  QueriesObserver,
} from "@tanstack/react-query";
import { RateLimiter } from "../src/services/market/opensea";
import { createNameRecord } from "../src/utils/nameRecords";
import { MAINNET_CONTRACTS } from "../src/config/contracts";

vi.mock("../src/config/env", () => ({
  OPENSEA_API_KEY: "test",
  OPENSEA_API_BASE_URL: "https://example.invalid",
  OPENSEA_WEB_BASE_URL: "https://example.invalid",
}));

afterEach(() => vi.useRealTimers());

it.each([
  { contract: MAINNET_CONTRACTS.ETH_REGISTRAR, identifier: "123" },
  { contract: MAINNET_CONTRACTS.ENS_V2_ETH_REGISTRY, identifier: "122" },
])(
  "rejects a quote for another asset $contract / $identifier",
  async (asset) => {
    vi.resetModules();
    const { fetchMarketPrice } = await import("../src/services/market/opensea");
    const name = {
      ...createNameRecord("alpha", "rpc"),
      protocol: "v2" as const,
      v2State: "registered" as const,
      status: "Active" as const,
      tokenId: "123",
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          asset,
          price: {
            currency: "ETH",
            decimals: 18,
            value: "1000000000000000000",
          },
        }),
      ),
    );
    await expect(fetchMarketPrice(name, "offers")).rejects.toThrow(
      "does not match the current token",
    );
  },
);

it("does not reuse a V2 quote after token regeneration", async () => {
  vi.resetModules();
  const { marketQueryOptions } = await import("../src/hooks/useMarketData");
  const name = {
    ...createNameRecord("alpha", "rpc"),
    protocol: "v2" as const,
    v2State: "registered" as const,
    status: "Active" as const,
    tokenId: "123",
  };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        asset: {
          contract: MAINNET_CONTRACTS.ENS_V2_ETH_REGISTRY,
          identifier: "123",
        },
        price: { currency: "ETH", decimals: 18, value: "1000000000000000000" },
      }),
    )
    .mockResolvedValueOnce(new Response("", { status: 404 }));
  vi.stubGlobal("fetch", fetch);
  const cache = new QueryClient();
  const old = marketQueryOptions(name, "offers", true);
  expect((await cache.fetchQuery(old))?.amount).toBe(1);
  const current = marketQueryOptions(
    { ...name, tokenId: "124" },
    "offers",
    true,
  );
  expect(await cache.fetchQuery(current)).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(cache.getQueryData(old.queryKey)).toMatchObject({ amount: 1 });
  cache.clear();
});

it("removes cancelled work from the queue and continues other requests", async () => {
  vi.useFakeTimers();
  const limiter = new RateLimiter();
  await Promise.all(
    Array.from({ length: 4 }, () => limiter.enqueue(async () => 1)),
  );
  const controller = new AbortController();
  const cancelled = vi.fn(async () => 2);
  const pending = limiter
    .enqueue(cancelled, controller.signal)
    .catch((error) => error);
  const remaining = vi.fn(async () => 3);
  const next = limiter.enqueue(remaining);
  controller.abort();
  expect(await pending).toBe(controller.signal.reason);
  await vi.advanceTimersByTimeAsync(1000);
  expect(cancelled).not.toHaveBeenCalled();
  expect(await next).toBe(3);
  expect(remaining).toHaveBeenCalledOnce();
  await expect(limiter.enqueue(cancelled, controller.signal)).rejects.toBe(
    controller.signal.reason,
  );
});

it("aborts both HTTP requests and restores the previous cached prices", async () => {
  const signals: AbortSignal[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn((_url: string, options: RequestInit) => {
      const signal = options.signal!;
      signals.push(signal);
      return new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(signal.reason), {
          once: true,
        });
      });
    }),
  );
  vi.resetModules();
  const { marketQueryOptions } = await import("../src/hooks/useMarketData");
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const record = {
    ...createNameRecord("alpha", "rpc"),
    status: "Active" as const,
    protocol: "v1" as const,
    v1WrapperState: "unwrapped" as const,
  };
  const options = [
    marketQueryOptions(record, "listings", true),
    marketQueryOptions(record, "offers", true),
  ].map((option) => ({ ...option, staleTime: 0 }));
  const previous = {
    amount: 1,
    currency: "ETH",
    url: "https://example.invalid",
  };
  for (const option of options) cache.setQueryData(option.queryKey, previous);
  const observer = new QueriesObserver(cache, options);
  const stop = observer.subscribe(() => {});
  await vi.waitFor(() => expect(signals).toHaveLength(2));
  stop();
  expect(signals.every((signal) => signal.aborted)).toBe(true);
  for (const option of options) {
    expect(cache.getQueryData(option.queryKey)).toEqual(previous);
    expect(cache.getQueryState(option.queryKey)?.status).toBe("success");
  }
  cache.clear();
});

it("keeps a shared request while another visible observer still needs it", async () => {
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const key = ["market-data", "shared"];
  const abort = vi.fn();
  const queryFn = ({ signal }: { signal: AbortSignal }) =>
    new Promise(() => signal.addEventListener("abort", abort, { once: true }));
  const first = new QueryObserver(cache, { queryKey: key, queryFn });
  const second = new QueryObserver(cache, { queryKey: key, queryFn });
  const stopFirst = first.subscribe(() => {});
  const stopSecond = second.subscribe(() => {});
  stopFirst();
  expect(abort).not.toHaveBeenCalled();
  stopSecond();
  expect(abort).toHaveBeenCalledOnce();
  expect(cache.getQueryState(key)?.fetchStatus).toBe("idle");
  const stopAgain = first.subscribe(() => {});
  expect(cache.getQueryState(key)?.fetchStatus).toBe("fetching");
  stopAgain();
  expect(abort).toHaveBeenCalledTimes(2);
  cache.clear();
});

it("caches each side independently and retries only the failed side", async () => {
  vi.resetModules();
  const { marketQueryOptions } = await import("../src/hooks/useMarketData");
  let offers = 0;
  const fetch = vi.fn(async (url: string) => {
    if (url.includes("/offers/") && ++offers === 1)
      return new Response("", { status: 503 });
    return Response.json({
      price: { currency: "ETH", decimals: 18, value: "1000000000000000000" },
    });
  });
  vi.stubGlobal("fetch", fetch);
  const name = {
    ...createNameRecord("alpha", "rpc"),
    status: "Active" as const,
    protocol: "v1" as const,
    v1WrapperState: "unwrapped" as const,
  };
  const listing = marketQueryOptions(name, "listings", true);
  const offer = marketQueryOptions(name, "offers", true);
  const cache = new QueryClient();
  const price = await cache.fetchQuery(listing);
  await expect(cache.fetchQuery(offer)).rejects.toThrow("503");
  expect(await cache.fetchQuery(listing)).toEqual(price);
  expect((await cache.fetchQuery(offer))?.amount).toBe(1);
  expect(fetch).toHaveBeenCalledTimes(3);
  expect(
    fetch.mock.calls.filter(([url]) => url.includes("/listings/")),
  ).toHaveLength(1);
  cache.clear();
});

it("retains a previous quote on refresh failure and removes it after a confirmed empty response", async () => {
  vi.useFakeTimers();
  vi.resetModules();
  const { marketQueryOptions } = await import("../src/hooks/useMarketData");
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        price: { currency: "ETH", decimals: 18, value: "1000000000000000000" },
      }),
    )
    .mockResolvedValueOnce(new Response("", { status: 503 }))
    .mockResolvedValueOnce(new Response("", { status: 404 }));
  vi.stubGlobal("fetch", fetch);
  const name = {
    ...createNameRecord("alpha", "rpc"),
    status: "Active" as const,
    protocol: "v1" as const,
    v1WrapperState: "unwrapped" as const,
  };
  const option = marketQueryOptions(name, "offers", true);
  const cache = new QueryClient();
  const price = await cache.fetchQuery(option);
  await vi.advanceTimersByTimeAsync(300_001);
  await expect(cache.fetchQuery(option)).rejects.toThrow("503");
  expect(cache.getQueryData(option.queryKey)).toEqual(price);
  expect(cache.getQueryState(option.queryKey)?.status).toBe("error");
  expect(await cache.fetchQuery(option)).toBeNull();
  expect(cache.getQueryState(option.queryKey)?.status).toBe("success");
  cache.clear();
});

it.each(["120", new Date(2_000_000_120_000).toUTCString()])(
  "honors Retry-After %s while allowing queued cancellation",
  async (header) => {
    vi.useFakeTimers();
    vi.setSystemTime(2_000_000_000_000);
    const limiter = new RateLimiter();
    expect(limiter.backoff(header)).toBe(Date.now() + 120_000);
    const controller = new AbortController();
    const cancelled = vi.fn(async () => 1);
    const stopped = limiter
      .enqueue(cancelled, controller.signal)
      .catch((error) => error);
    const remaining = vi.fn(async () => 2);
    const pending = limiter.enqueue(remaining);
    controller.abort();
    expect(await stopped).toBe(controller.signal.reason);
    await vi.advanceTimersByTimeAsync(119_999);
    expect(remaining).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toBe(2);
    expect(cancelled).not.toHaveBeenCalled();
  },
);

it("uses bounded exponential backoff when Retry-After is absent or invalid", () => {
  vi.useFakeTimers();
  const limiter = new RateLimiter();
  const now = Date.now();
  expect(limiter.backoff(null)).toBe(now + 30_000);
  expect(limiter.backoff("invalid")).toBe(now + 60_000);
  expect(limiter.backoff(null)).toBe(now + 120_000);
  expect(limiter.backoff(null)).toBe(now + 240_000);
  expect(limiter.backoff(null)).toBe(now + 300_000);
  expect(limiter.backoff(null)).toBe(now + 300_000);
});

it("applies an HTTP 429 cooldown to all subsequent market requests", async () => {
  vi.useFakeTimers();
  vi.resetModules();
  const { fetchMarketPrice } = await import("../src/services/market/opensea");
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response("", { status: 429, headers: { "Retry-After": "90" } }),
    )
    .mockResolvedValue(new Response("", { status: 404 }));
  vi.stubGlobal("fetch", fetch);
  const name = {
    ...createNameRecord("alpha", "rpc"),
    status: "Active" as const,
    protocol: "v1" as const,
    v1WrapperState: "unwrapped" as const,
  };
  const error = await fetchMarketPrice(name, "listings").catch(
    (error) => error,
  );
  expect(error.retryAt).toBe(Date.now() + 90_000);
  const next = fetchMarketPrice(name, "offers");
  await vi.advanceTimersByTimeAsync(89_999);
  expect(fetch).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await next).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
});

it("rechecks a server cooldown received while the request budget is already waiting", async () => {
  vi.useFakeTimers();
  const limiter = new RateLimiter();
  await Promise.all(
    Array.from({ length: 4 }, () => limiter.enqueue(async () => 1)),
  );
  const callback = vi.fn(async () => 2);
  const pending = limiter.enqueue(callback);
  limiter.backoff("120");
  await vi.advanceTimersByTimeAsync(1000);
  expect(callback).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(119_000);
  expect(await pending).toBe(2);
});

it("clears the wait timer after the last cancellation and keeps the cooldown for later work", async () => {
  vi.useFakeTimers();
  const limiter = new RateLimiter();
  limiter.backoff("120");
  const controller = new AbortController();
  const pending = limiter
    .enqueue(async () => 1, controller.signal)
    .catch((error) => error);
  controller.abort();
  expect(await pending).toBe(controller.signal.reason);
  await vi.advanceTimersByTimeAsync(0);
  expect(vi.getTimerCount()).toBe(0);
  const callback = vi.fn(async () => 2);
  const later = limiter.enqueue(callback);
  await vi.advanceTimersByTimeAsync(119_999);
  expect(callback).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(await later).toBe(2);
});
