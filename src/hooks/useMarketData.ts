// src/hooks/useMarketData.ts

import { useQuery } from "@tanstack/react-query";
import { fetchSingleMarketData } from "../services/market/opensea";
import { currentAsset } from "../utils/ens";
import type { NameRecord } from "../types/ensNames";

export const useMarketData = (record: NameRecord, isVisible: boolean) => {
  const asset = currentAsset(record);
  return useQuery({
    queryKey: ["market-data", record.label, asset?.contract, asset?.tokenId],
    queryFn: () => fetchSingleMarketData(record),
    // 只有当行可见，且域名不可注册（已注册状态）时，才发起请求
    enabled: isVisible && record.protocol === "v1" && !!asset,
    staleTime: (query) =>
      query.state.data?.listingUnavailable || query.state.data?.offerUnavailable
        ? 0
        : 300_000,
    refetchInterval: (query) =>
      query.state.data?.listingUnavailable || query.state.data?.offerUnavailable
        ? 60_000
        : false,
    refetchOnWindowFocus: false,
    retry: false,
  });
};
