import { useEffect, useState } from "react";
import {
  EMPTY_TTL,
  MAX_QUOTE_AGE,
  QUOTE_TTL,
  dispatchTime,
  readQuotes,
  writeQuote,
} from "../services/market/quoteCache";
import {
  focusManager,
  queryOptions,
  useQueries,
  useQueryClient,
  type QueryClient,
  type QueryObserverResult,
} from "@tanstack/react-query";
import {
  fetchMarketPrice,
  marketAsset,
  MarketRequestError,
  type MarketSide,
} from "../services/market/opensea";
import { OPENSEA_API_KEY } from "../config/env";
import { currentAsset } from "../utils/ens";
import type { NameRecord } from "../types/ensNames";
import type { MarketQuote, SimpleMarketData } from "../types/marketData";

export const marketKey = (
  label: string,
  asset: ReturnType<typeof currentAsset>,
) => ["market-data", label, asset?.contract, asset?.tokenId] as const;

export function cacheId(
  record: NameRecord,
  asset: NonNullable<ReturnType<typeof currentAsset>>,
) {
  return `1:${record.labelhash}:${asset.contract}:${asset.tokenId}`;
}

export async function restoreQuotes(
  client: QueryClient,
  id: string,
  key: ReturnType<typeof marketKey>,
  signal: AbortSignal,
) {
  const sides = ["listings", "offers"] as const;
  const missing = (side: MarketSide) => {
    const state = client.getQueryState([...key, side]);
    return (
      !state || (state.status === "pending" && state.fetchStatus === "idle")
    );
  };
  if (!sides.some(missing)) return;
  const quotes = await readQuotes(id, key[1]);
  if (signal.aborted) return;
  sides.forEach((side, index) => {
    const entry = quotes[index];
    if (entry && missing(side))
      client.setQueryData([...key, side], entry.data, {
        updatedAt: entry.updatedAt,
      });
  });
}

function useQuoteRestore(
  record: NameRecord,
  asset: ReturnType<typeof currentAsset>,
) {
  const client = useQueryClient();
  const id = asset ? cacheId(record, asset) : undefined;
  const [ready, setReady] = useState<string>();
  const { label } = record;
  const contract = asset?.contract;
  const tokenId = asset?.tokenId;
  useEffect(() => {
    if (!id) {
      // Offscreen queries may be garbage-collected before the row returns.
      if (ready) setReady(undefined);
      return;
    }
    if (!contract || !tokenId || id === ready) return;
    const controller = new AbortController();
    // A blocked database must never hold up the OpenSea queue.
    const finish = () => {
      if (controller.signal.aborted) return;
      clearTimeout(timer);
      controller.abort();
      setReady(id);
    };
    const timer = setTimeout(finish, 150);
    void restoreQuotes(
      client,
      id,
      marketKey(label, { contract, tokenId }),
      controller.signal,
    ).then(finish, finish);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [client, id, ready, label, contract, tokenId]);
  return !!id && ready === id;
}

function freshness(quote: MarketQuote | null | undefined, updatedAt: number) {
  if (!quote) return EMPTY_TTL;
  if (quote.needsRefresh) return 0;
  const lifetime = quote.expiresAt
    ? quote.expiresAt * 1000 - updatedAt
    : Infinity;
  return Math.max(0, Math.min(QUOTE_TTL, lifetime));
}

// Cache age is measured from the last successful response, never from restoration.
export function quoteView(
  result: Pick<
    QueryObserverResult<MarketQuote | null>,
    "data" | "dataUpdatedAt" | "isError" | "isFetching"
  > & { isPaused?: boolean },
  now: number,
  restoring = false,
) {
  const { data, dataUpdatedAt, isError, isFetching, isPaused } = result;
  const age = now - dataUpdatedAt;
  const expired = !!data?.expiresAt && data.expiresAt * 1000 <= now;
  const stale = age >= freshness(data, dataUpdatedAt);
  const quote =
    expired || age >= MAX_QUOTE_AGE || (data === null && (stale || isError))
      ? undefined
      : data;
  const outdated = !!quote && (stale || isError);
  return {
    quote: outdated && quote ? { ...quote, needsRefresh: true } : quote,
    loading:
      quote === undefined && !isError && !isPaused && (restoring || isFetching),
    unavailable:
      isError ||
      (quote === undefined &&
        (isPaused || expired || data !== undefined) &&
        !isFetching),
  };
}

function useCachedSide(
  result: QueryObserverResult<MarketQuote | null>,
  enabled: boolean,
  restoring: boolean,
  now: number,
) {
  // Use the existing render clock only for a visible quote reaching its TTL.
  const due =
    enabled &&
    result.isSuccess &&
    result.fetchStatus === "idle" &&
    result.isStale &&
    focusManager.isFocused();
  const { refetch } = result;
  useEffect(() => {
    if (due) void refetch({ cancelRefetch: false });
  }, [due, refetch]);
  return quoteView(result, now, restoring);
}

export function marketQueryOptions(
  record: NameRecord,
  side: MarketSide,
  enabled: boolean,
) {
  const asset = marketAsset(record);
  const canFetch = enabled && !!OPENSEA_API_KEY && !!asset;
  return queryOptions({
    queryKey: [...marketKey(record.label, asset ?? currentAsset(record)), side],
    queryFn: async ({ signal }) => {
      if (!asset || !canFetch)
        throw new MarketRequestError("Market asset not confirmed");
      const id = cacheId(record, asset);
      let dispatchedAt: number | undefined;
      try {
        const quote = await fetchMarketPrice(record, side, signal, () => {
          dispatchedAt = dispatchTime();
        });
        signal.throwIfAborted();
        if (quote?.expiresAt && quote.expiresAt * 1000 <= Date.now()) {
          throw new MarketRequestError("OpenSea returned an expired order");
        }
        void writeQuote(id, side, quote, Date.now(), dispatchedAt);
        return quote;
      } catch (error) {
        if (!signal.aborted && dispatchedAt !== undefined)
          void writeQuote(id, side, undefined, Date.now(), dispatchedAt);
        throw error;
      }
    },
    enabled: canFetch,
    staleTime: ({ state }) => freshness(state.data, state.dataUpdatedAt),
    refetchInterval: (query) => {
      if (!canFetch || !query.state.error) return false;
      const retryAt =
        query.state.error instanceof MarketRequestError
          ? query.state.error.retryAt
          : 0;
      return Math.min(Math.max(60_000, retryAt - Date.now()), 2_147_483_647);
    },
    refetchOnWindowFocus: false,
    retry: false,
  });
}

export const useMarketData = (
  record: NameRecord,
  isVisible: boolean,
  keepCachedQuote = false,
) => {
  const asset = marketAsset(record);
  const previous =
    keepCachedQuote && !asset && !record.isPlaceholder
      ? record.previousOwnership
      : undefined;
  // Keep the previous asset's cached quotes visible while verifying the NFT.
  // Only a confirmed current asset can start a request.
  const quoteRecord = previous
    ? { ...record, v1WrapperState: previous.v1WrapperState }
    : record;
  const requested = isVisible && !!asset && !!OPENSEA_API_KEY;
  const enabled = useQuoteRestore(record, requested ? asset : null);
  const [listing, offer] = useQueries({
    queries: [
      marketQueryOptions(quoteRecord, "listings", enabled),
      marketQueryOptions(quoteRecord, "offers", enabled),
    ],
    // The last visible subscriber leaving aborts both queued and running work.
    subscribed: enabled,
  });

  const restoring = requested && !enabled;
  const now = Date.now();
  const ask = useCachedSide(listing, enabled, restoring, now);
  const bid = useCachedSide(offer, enabled, restoring, now);
  const data: SimpleMarketData = {
    listingLoading: ask.loading,
    offerLoading: bid.loading,
    listing: ask.quote,
    offer: bid.quote,
    listingUnavailable: ask.unavailable,
    offerUnavailable: bid.unavailable,
  };
  return {
    data,
    isPreviousAsset: !!previous || !!record.isPlaceholder,
    isLoading: (ask.loading || bid.loading) && !ask.quote && !bid.quote,
  };
};
