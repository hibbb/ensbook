// src/services/market/opensea.ts

import { formatUnits } from "viem";
import {
  OPENSEA_API_BASE_URL,
  OPENSEA_API_KEY,
  OPENSEA_WEB_BASE_URL,
} from "../../config/env";
import { currentAsset } from "../../utils/ens";
import type { NameRecord } from "../../types/ensNames";
import type { SimpleMarketData } from "../../types/marketData";

export type MarketSide = "listings" | "offers";
export type MarketQuote = NonNullable<SimpleMarketData["listing"]>;

export class MarketRequestError extends Error {
  constructor(
    message: string,
    readonly retryAt = Date.now() + 60_000,
  ) {
    super(message);
  }
}

const ALLOWED_CURRENCIES = ["ETH", "WETH", "USDC", "USDT", "DAI"];

const getHeaders = () => {
  const headers: HeadersInit = {
    accept: "application/json",
  };
  if (OPENSEA_API_KEY) {
    headers["X-API-KEY"] = OPENSEA_API_KEY;
  }
  return headers;
};

// ==========================================
// 1. 全局限流器 (Rate Limiter)
// ==========================================
export class RateLimiter {
  private queue: (() => void)[] = [];
  private isProcessing = false;
  // Conservative client-side request budget.
  private readonly MAX_RPS = 4;
  private requestTimes: number[] = [];
  private blockedUntil = 0;
  private rateLimitCount = 0;
  private wakeUp?: () => void;

  backoff(retryAfter: string | null) {
    const now = Date.now();
    const value = retryAfter?.trim() ?? "";
    const delay = /^\d+$/.test(value)
      ? Number(value) * 1000
      : Date.parse(value) - now;
    const fallback = Math.min(30_000 * 2 ** this.rateLimitCount, 300_000);
    this.rateLimitCount = Math.min(this.rateLimitCount + 1, 4);
    const wait =
      delay > 0 && Number.isSafeInteger(now + delay) ? delay : fallback;
    this.blockedUntil = Math.max(this.blockedUntil, now + wait);
    return this.blockedUntil;
  }

  resetBackoff() {
    this.rateLimitCount = 0;
  }

  async enqueue<T>(fn: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    signal?.throwIfAborted();
    return new Promise((resolve, reject) => {
      const onAbort = () => {
        const index = this.queue.indexOf(task);
        if (index >= 0) {
          this.queue.splice(index, 1);
          reject(signal?.reason);
          if (this.queue.length === 0) this.wakeUp?.();
        }
      };
      const task = () => {
        signal?.removeEventListener("abort", onAbort);
        if (signal?.aborted) {
          reject(signal.reason);
          return;
        }
        Promise.resolve().then(fn).then(resolve, reject);
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      this.queue.push(task);
      this.processQueue();
    });
  }

  private async processQueue() {
    if (this.isProcessing) return;
    this.isProcessing = true;

    while (this.queue.length > 0) {
      const now = Date.now();
      this.requestTimes = this.requestTimes.filter((time) => now - time < 1000);
      const budgetWait =
        this.requestTimes.length >= this.MAX_RPS
          ? this.requestTimes[0] + 1000 - now
          : 0;
      const wait = Math.max(this.blockedUntil - now, budgetWait);
      if (wait > 0) {
        await new Promise<void>((resolve) => {
          const timer = setTimeout(
            () => {
              this.wakeUp = undefined;
              resolve();
            },
            Math.min(wait, 2_147_483_647),
          );
          this.wakeUp = () => {
            clearTimeout(timer);
            this.wakeUp = undefined;
            resolve();
          };
        });
        continue;
      }

      const task = this.queue.shift();
      if (task) {
        this.requestTimes.push(Date.now());
        task(); // 异步执行，不阻塞队列
      }
    }

    this.isProcessing = false;
  }
}

export const openSeaRateLimiter = new RateLimiter();

// ==========================================
// 2. 单体查询逻辑
// ==========================================
async function fetchBestPrice(
  asset: NonNullable<ReturnType<typeof currentAsset>>,
  side: MarketSide,
  signal?: AbortSignal,
): Promise<MarketQuote | null> {
  const { tokenId, contract } = asset;
  const url = `${OPENSEA_API_BASE_URL}/${side}/collection/ens/nfts/${tokenId}/best?contract_address=${encodeURIComponent(contract)}`;

  try {
    signal?.throwIfAborted();
    const res = await fetch(url, {
      headers: getHeaders(),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(8000)])
        : AbortSignal.timeout(8000),
    });

    if (res.status === 429) {
      const retryAt = openSeaRateLimiter.backoff(
        res.headers.get("Retry-After"),
      );
      throw new MarketRequestError("OpenSea rate limit reached", retryAt);
    }
    if (res.status === 404) {
      openSeaRateLimiter.resetBackoff();
      return null;
    }
    if (!res.ok) throw new MarketRequestError(`OpenSea HTTP ${res.status}`);
    openSeaRateLimiter.resetBackoff();

    const data = await res.json();
    if (
      data.asset &&
      (typeof data.asset.contract !== "string" ||
        data.asset.contract.toLowerCase() !== contract.toLowerCase() ||
        data.asset.identifier !== tokenId)
    ) {
      throw new MarketRequestError(
        "OpenSea asset does not match the current token",
      );
    }
    if (
      data.criteria?.contract?.address &&
      data.criteria.contract.address.toLowerCase() !== contract.toLowerCase()
    ) {
      throw new MarketRequestError(
        "OpenSea criteria contract does not match the current token",
      );
    }
    const priceObj =
      data?.price_per_item ?? data?.price?.current ?? data?.price;

    if (!priceObj || !priceObj.value)
      throw new MarketRequestError("Invalid OpenSea price");

    const currency = priceObj.currency;

    if (
      typeof currency !== "string" ||
      !ALLOWED_CURRENCIES.includes(currency.toUpperCase())
    ) {
      throw new MarketRequestError("Unsupported OpenSea currency");
    }

    const decimals = priceObj.decimals;
    if (!Number.isInteger(decimals) || decimals < 0 || decimals > 36)
      throw new MarketRequestError("Invalid OpenSea decimals");
    const value = priceObj.value;
    const amount = parseFloat(formatUnits(BigInt(value), decimals));

    if (!Number.isFinite(amount) || amount <= 0)
      throw new MarketRequestError("Invalid OpenSea amount");
    return {
      amount,
      currency: currency.toUpperCase(),
      url: `${OPENSEA_WEB_BASE_URL}/assets/ethereum/${contract}/${tokenId}`,
    };
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof MarketRequestError) throw error;
    throw new MarketRequestError("OpenSea request failed");
  }
}

// ==========================================
// 3. 暴露给 Hook 的单条记录获取函数
// ==========================================
export async function fetchMarketPrice(
  record: NameRecord,
  side: MarketSide,
  signal?: AbortSignal,
): Promise<MarketQuote | null> {
  signal?.throwIfAborted();
  const asset = currentAsset(record);
  if (!OPENSEA_API_KEY || !asset) return null;
  const price = await openSeaRateLimiter.enqueue(
    () => fetchBestPrice(asset, side, signal),
    signal,
  );
  signal?.throwIfAborted();
  return price;
}
