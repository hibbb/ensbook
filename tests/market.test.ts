import { afterEach, expect, it, vi } from "vitest";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import {
  RateLimiter,
  fetchSingleMarketData,
} from "../src/services/market/opensea";
import { createNameRecord } from "../src/utils/nameRecords";

vi.mock("../src/config/env", () => ({
  OPENSEA_API_KEY: "test",
  OPENSEA_API_BASE_URL: "https://example.invalid",
  OPENSEA_WEB_BASE_URL: "https://example.invalid",
}));

afterEach(() => vi.useRealTimers());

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
  const cache = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const key = ["market-data", "alpha"];
  const previous = {
    listing: { amount: 1, currency: "ETH", url: "https://example.invalid" },
  };
  cache.setQueryData(key, previous);
  const record = {
    ...createNameRecord("alpha", "rpc"),
    status: "Active" as const,
    protocol: "v1" as const,
    v1WrapperState: "unwrapped" as const,
  };
  const result = cache
    .fetchQuery({
      queryKey: key,
      queryFn: ({ signal }) => fetchSingleMarketData(record, signal),
    })
    .catch((error) => error);
  await vi.waitFor(() => expect(signals).toHaveLength(2));
  await cache.cancelQueries({
    queryKey: key,
    exact: true,
    predicate: (query) => !query.isActive(),
  });
  await result;
  expect(signals.every((signal) => signal.aborted)).toBe(true);
  expect(cache.getQueryData(key)).toEqual(previous);
  expect(cache.getQueryState(key)?.status).toBe("success");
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
