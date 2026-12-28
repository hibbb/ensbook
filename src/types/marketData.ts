import type { Address, Hex } from "viem";

export interface MarketQuote {
  amount: number;
  currency: string;
  url: string;
  exactAmount?: string;
  needsRefresh?: boolean;
  maker?: Address;
  createdAt?: number;
  expiresAt?: number;
  scope?: "item" | "collection" | "trait";
}

export interface SimpleMarketData {
  listingLoading?: boolean;
  offerLoading?: boolean;
  listingUnavailable?: boolean;
  offerUnavailable?: boolean;
  // null = confirmed empty, undefined = no result yet.
  listing?: MarketQuote | null;
  offer?: MarketQuote | null;
}

export interface MarketSale {
  transaction: Hex;
  time: number;
  amount: string;
  currency: string;
}
