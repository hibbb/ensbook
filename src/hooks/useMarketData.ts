import { queryOptions, useQueries } from "@tanstack/react-query";
import {
  fetchMarketPrice,
  MarketRequestError,
  type MarketSide,
} from "../services/market/opensea";
import { OPENSEA_API_KEY } from "../config/env";
import { currentAsset } from "../utils/ens";
import type { NameRecord } from "../types/ensNames";
import type { SimpleMarketData } from "../types/marketData";

export function marketQueryOptions(
  record: NameRecord,
  side: MarketSide,
  enabled: boolean,
) {
  const asset = currentAsset(record);
  return queryOptions({
    queryKey: [
      "market-data",
      record.label,
      asset?.contract,
      asset?.tokenId,
      side,
    ],
    queryFn: ({ signal }) => fetchMarketPrice(record, side, signal),
    enabled,
    staleTime: 300_000,
    refetchInterval: (query) => {
      if (!enabled || !query.state.error) return false;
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

export const useMarketData = (record: NameRecord, isVisible: boolean) => {
  const enabled =
    isVisible &&
    record.protocol === "v1" &&
    !!currentAsset(record) &&
    !!OPENSEA_API_KEY;
  const [listing, offer] = useQueries({
    queries: [
      marketQueryOptions(record, "listings", enabled),
      marketQueryOptions(record, "offers", enabled),
    ],
    // The last visible subscriber leaving aborts both queued and running work.
    subscribed: enabled,
  });
  const data: SimpleMarketData = {
    listingLoading: listing.isLoading,
    offerLoading: offer.isLoading,
    listing: listing.data ?? undefined,
    offer: offer.data ?? undefined,
    listingUnavailable: listing.isError,
    offerUnavailable: offer.isError,
  };
  return {
    data,
    isLoading:
      (listing.isLoading || offer.isLoading) && !listing.data && !offer.data,
  };
};
