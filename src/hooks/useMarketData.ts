// src/hooks/useMarketData.ts

import { useQuery } from "@tanstack/react-query";
import { fetchSingleMarketData } from "../services/market/opensea";
import { currentAsset } from "../utils/ens";
import type { NameRecord } from "../types/ensNames";

export const useMarketData = (record: NameRecord, isVisible: boolean) => {
  const asset = currentAsset(record);
  const enabled = isVisible && record.protocol === "v1" && !!asset;

  return useQuery({
    queryKey: ["market-data", record.label, asset?.contract, asset?.tokenId],
    queryFn: ({ signal }) => fetchSingleMarketData(record, signal),
    enabled,
    // Unsubscribe offscreen rows so unused requests abort through the query signal.
    subscribed: enabled,
    staleTime: (query) =>
      query.state.data?.listingUnavailable || query.state.data?.offerUnavailable
        ? 0
        : 300_000,
    refetchInterval: (query) =>
      enabled &&
      (query.state.data?.listingUnavailable ||
        query.state.data?.offerUnavailable)
        ? 60_000
        : false,
    refetchOnWindowFocus: false,
    retry: false,
  });
};
