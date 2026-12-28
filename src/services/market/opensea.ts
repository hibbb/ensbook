// src/services/market/opensea.ts

import { formatUnits, isAddress, zeroAddress } from "viem";
import { OPENSEA_API_BASE_URL, OPENSEA_API_KEY } from "../../config/env";
import { openSeaUrl } from "../../utils/openSeaUrl";
import { currentAsset } from "../../utils/ens";
import type { NameRecord } from "../../types/ensNames";
import type { MarketQuote, MarketSale } from "../../types/marketData";
import { timestamp } from "../../utils/lifecycle";

export type MarketSide = "listings" | "offers";
type MarketAsset = NonNullable<ReturnType<typeof currentAsset>>;

export class MarketRequestError extends Error {
  constructor(
    message: string,
    readonly retryAt = Date.now() + 60_000,
  ) {
    super(message);
  }
}

export const ALLOWED_CURRENCIES = ["ETH", "WETH", "USDC", "USDT", "DAI"];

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
  private queue: { run: () => void; asset?: string }[] = [];
  private preferredAssets = new Map<string, number>();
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

  preferAsset(asset: MarketAsset) {
    const key = marketAssetKey(asset);
    this.preferredAssets.set(key, (this.preferredAssets.get(key) ?? 0) + 1);
    return () => {
      const count = this.preferredAssets.get(key) ?? 0;
      if (count <= 1) this.preferredAssets.delete(key);
      else this.preferredAssets.set(key, count - 1);
    };
  }

  async enqueue<T>(
    fn: () => Promise<T>,
    signal?: AbortSignal,
    asset?: MarketAsset,
  ): Promise<T> {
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
      const run = () => {
        signal?.removeEventListener("abort", onAbort);
        if (signal?.aborted) {
          reject(signal.reason);
          return;
        }
        Promise.resolve().then(fn).then(resolve, reject);
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      const task = { run, asset: asset && marketAssetKey(asset) };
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

      const preferred = this.queue.findIndex(
        ({ asset }) => asset && this.preferredAssets.has(asset),
      );
      const [task] = this.queue.splice(Math.max(0, preferred), 1);
      if (task) {
        this.requestTimes.push(Date.now());
        task.run();
      }
    }

    this.isProcessing = false;
  }
}

export const openSeaRateLimiter = new RateLimiter();

function marketAssetKey(asset: MarketAsset) {
  return `${asset.contract.toLowerCase()}:${asset.tokenId}`;
}

async function requestOpenSea(
  path: string,
  signal?: AbortSignal,
  expectedEmptyMessage?: string,
) {
  try {
    signal?.throwIfAborted();
    const timeout = AbortSignal.timeout(8000);
    const res = await fetch(`${OPENSEA_API_BASE_URL}/${path}`, {
      headers: getHeaders(),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (res.status === 429) {
      throw new MarketRequestError(
        "OpenSea rate limit reached",
        openSeaRateLimiter.backoff(res.headers.get("Retry-After")),
      );
    }
    if (res.status === 404 && expectedEmptyMessage) {
      // Missing NFTs also return NOT_FOUND. Only a matching order lookup can confirm absence.
      const body = await res.json().catch(() => null);
      signal?.throwIfAborted();
      if (
        Array.isArray(body?.codes) &&
        body.codes.length === 1 &&
        body.codes[0] === "NOT_FOUND" &&
        Array.isArray(body.errors) &&
        body.errors.length === 1 &&
        body.errors[0] === expectedEmptyMessage
      ) {
        openSeaRateLimiter.resetBackoff();
        return null;
      }
    }
    if (!res.ok) throw new MarketRequestError(`OpenSea HTTP ${res.status}`);
    openSeaRateLimiter.resetBackoff();
    const result = await res.json();
    signal?.throwIfAborted();
    if (!result || typeof result !== "object" || Array.isArray(result)) {
      throw new MarketRequestError("Invalid OpenSea response");
    }
    return result;
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof MarketRequestError) throw error;
    throw new MarketRequestError("OpenSea request failed");
  }
}

function matchesAsset(
  data: { contract?: unknown; identifier?: unknown },
  { contract, tokenId }: MarketAsset,
) {
  return (
    typeof data.contract === "string" &&
    data.contract.toLowerCase() === contract.toLowerCase() &&
    data.identifier === tokenId
  );
}

function priceAmount(value: unknown, decimals: unknown) {
  // OpenSea sends integer amounts as strings. Accept legacy safe integers too.
  const integer =
    typeof value === "number" && Number.isSafeInteger(value)
      ? String(value)
      : value;
  if (
    typeof integer !== "string" ||
    !/^\d{1,78}$/.test(integer) ||
    typeof decimals !== "number" ||
    !Number.isInteger(decimals) ||
    decimals < 0 ||
    decimals > 36
  )
    return null;
  const units = BigInt(integer);
  return units > 0n ? formatUnits(units, decimals) : null;
}

function offerScope(
  asset: unknown,
  criteria:
    | {
        collection?: { slug?: unknown };
        traits?: unknown;
        numeric_traits?: unknown;
        trait?: unknown;
        encoded_token_ids?: unknown;
      }
    | null
    | undefined,
): MarketQuote["scope"] {
  if (
    criteria &&
    ((Array.isArray(criteria.traits) && criteria.traits.length) ||
      (Array.isArray(criteria.numeric_traits) &&
        criteria.numeric_traits.length) ||
      (criteria.trait && typeof criteria.trait === "object"))
  )
    return "trait";
  if (
    criteria?.collection?.slug === "ens" &&
    criteria.encoded_token_ids == null
  )
    return "collection";
  if (asset && !criteria) return "item";
}

async function fetchBestPrice(
  label: string,
  asset: MarketAsset,
  side: MarketSide,
  signal?: AbortSignal,
): Promise<MarketQuote | null> {
  const { tokenId, contract } = asset;
  const data = await requestOpenSea(
    `${side}/collection/ens/nfts/${tokenId}/best?contract_address=${encodeURIComponent(contract)}`,
    signal,
    `No ${side} found for NFT ${tokenId} in collection ens`,
  );
  if (data === null) return null;
  if (
    (data.asset && !matchesAsset(data.asset, asset)) ||
    (data.chain != null && data.chain !== "ethereum")
  ) {
    throw new MarketRequestError(
      "OpenSea asset does not match the current token",
    );
  }
  const criteriaContract = data.criteria?.contract?.address;
  if (
    criteriaContract != null &&
    (typeof criteriaContract !== "string" ||
      criteriaContract.toLowerCase() !== contract.toLowerCase())
  ) {
    throw new MarketRequestError(
      "OpenSea criteria contract does not match the current token",
    );
  }
  const price = data.price_per_item ?? data.price?.current ?? data.price;
  const currency =
    typeof price?.currency === "string" ? price.currency.toUpperCase() : "";
  if (!ALLOWED_CURRENCIES.includes(currency))
    throw new MarketRequestError("Unsupported OpenSea currency");
  const exactAmount = priceAmount(price.value, price.decimals);
  if (exactAmount === null)
    throw new MarketRequestError("Invalid OpenSea amount");
  const params = data.protocol_data?.parameters;
  const maker =
    isAddress(params?.offerer) && params.offerer !== zeroAddress
      ? params.offerer
      : undefined;
  const createdAt = timestamp(data.order_created_at) || undefined;
  const expiresAt = timestamp(params?.endTime) || undefined;
  return {
    amount: Number(exactAmount),
    exactAmount,
    currency,
    url: openSeaUrl(label),
    maker,
    createdAt,
    expiresAt,
    scope:
      side === "offers" ? offerScope(data.asset, data.criteria) : undefined,
  };
}

// A borrowed RPC snapshot can supply a display key, but cannot authorize a lookup.
export function marketAsset(record: NameRecord) {
  return record.isPlaceholder ? null : currentAsset(record);
}

export async function fetchMarketPrice(
  record: NameRecord,
  side: MarketSide,
  signal?: AbortSignal,
  onDispatch?: () => void,
): Promise<MarketQuote | null> {
  signal?.throwIfAborted();
  const asset = marketAsset(record);
  if (!OPENSEA_API_KEY || !asset) return null;
  return openSeaRateLimiter.enqueue(
    () => {
      onDispatch?.();
      return fetchBestPrice(record.label, asset, side, signal);
    },
    signal,
    asset,
  );
}

export async function fetchRecentSales(
  asset: MarketAsset,
  signal: AbortSignal,
) {
  return openSeaRateLimiter.enqueue(
    async () => {
      const { contract, tokenId } = asset;
      const data = await requestOpenSea(
        `events/chain/ethereum/contract/${contract}/nfts/${tokenId}?event_type=sale&limit=3`,
        signal,
      );
      if (!Array.isArray(data?.asset_events))
        throw new MarketRequestError("Invalid OpenSea sale history");

      const sales = new Map<string, MarketSale>();
      let partial = false;
      for (const event of data.asset_events) {
        const time = timestamp(event?.event_timestamp);
        const transaction = event?.transaction;
        const amount = priceAmount(
          event?.payment?.quantity,
          event?.payment?.decimals,
        );
        const currency = event?.payment?.symbol;
        if (
          event?.event_type !== "sale" ||
          event.chain !== "ethereum" ||
          !event.nft ||
          !matchesAsset(event.nft, asset) ||
          event.quantity !== 1 ||
          typeof transaction !== "string" ||
          !/^0x[a-fA-F0-9]{64}$/.test(transaction) ||
          !time ||
          amount === null ||
          typeof currency !== "string" ||
          !/^[A-Za-z0-9]{1,16}$/.test(currency)
        ) {
          partial = true;
          continue;
        }
        const hash = transaction.toLowerCase() as MarketSale["transaction"];
        sales.set(hash, { transaction: hash, time, amount, currency });
      }
      return {
        sales: Array.from(sales.values())
          .sort((a, b) => b.time - a.time)
          .slice(0, 3),
        partial,
      };
    },
    signal,
    asset,
  );
}
