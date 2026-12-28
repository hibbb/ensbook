import { isAddress, zeroAddress } from "viem";
import type { MarketQuote } from "../../types/marketData";
import { timestamp } from "../../utils/lifecycle";
import { openSeaUrl } from "../../utils/openSeaUrl";
import { ALLOWED_CURRENCIES, type MarketSide } from "./opensea";

const STORE = "quotes";
const HOUR = 3_600_000;
const CLEANUP_INTERVAL = 5 * 60_000;
export const QUOTE_TTL = 2 * HOUR;
export const EMPTY_TTL = 4 * HOUR;
export const MAX_QUOTE_AGE = 12 * HOUR;

type Entry = {
  key: string;
  updatedAt: number;
  discardAt: number;
  quote: Omit<MarketQuote, "url"> | null;
  confirmedEmpty?: boolean;
  dispatchedAt?: number;
  failed?: boolean;
};

let connection: Promise<IDBDatabase> | undefined;
let nextCleanup = 0;
let retryOpenAt = 0;

function database() {
  if (retryOpenAt && Date.now() >= retryOpenAt) {
    connection = undefined;
    retryOpenAt = 0;
  }
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("ensbook-market", 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(STORE, { keyPath: "key" });
      store.createIndex("discardAt", "discardAt");
    };
    let blocked = false;
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Market cache unavailable"));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) return db.close();
      db.onclose = db.onversionchange = () => {
        db.close();
        connection = undefined;
      };
      resolve(db);
    };
  }).catch((error) => {
    // Share the failure across rows, but let later requests reopen the database.
    retryOpenAt = Date.now() + 30_000;
    throw error;
  });
  return connection;
}

function cleanup(db: IDBDatabase, now: number) {
  if (now < nextCleanup) return;
  nextCleanup = now + CLEANUP_INTERVAL;
  const store = db.transaction(STORE, "readwrite").objectStore(STORE);
  const request = store
    .index("discardAt")
    .openKeyCursor(IDBKeyRange.upperBound(now));
  request.onsuccess = () => {
    const cursor = request.result;
    if (!cursor) return;
    store.delete(cursor.primaryKey);
    cursor.continue();
  };
}

function discardAt(quote: Entry["quote"], updatedAt: number) {
  if (quote === null) return updatedAt + EMPTY_TTL;
  return Math.min(
    updatedAt + MAX_QUOTE_AGE,
    quote.expiresAt ? quote.expiresAt * 1000 : Infinity,
  );
}

// Never trust a persisted link or pass unchecked addresses to the dashboard.
function decode(
  entry: Entry | undefined,
  key: string,
  label: string,
  now: number,
) {
  if (
    !entry ||
    entry.key !== key ||
    !Number.isSafeInteger(entry.updatedAt) ||
    entry.updatedAt <= 0 ||
    entry.updatedAt > now ||
    entry.discardAt <= now
  )
    return;
  const { quote, updatedAt } = entry;
  // Older caches treated every HTTP 404 as an empty market.
  if (quote === null && (entry.failed || entry.confirmedEmpty !== true)) return;
  if (
    quote !== null &&
    (!quote ||
      typeof quote.exactAmount !== "string" ||
      !/^\d{1,78}(\.\d{1,36})?$/.test(quote.exactAmount) ||
      Number(quote.exactAmount) !== quote.amount ||
      !(quote.amount > 0) ||
      !ALLOWED_CURRENCIES.includes(quote.currency) ||
      (quote.maker !== undefined &&
        (typeof quote.maker !== "string" ||
          !isAddress(quote.maker) ||
          quote.maker === zeroAddress)) ||
      (quote.scope !== undefined &&
        !["item", "collection", "trait"].includes(quote.scope)) ||
      [quote.createdAt, quote.expiresAt].some(
        (time) => time !== undefined && (!time || timestamp(time) !== time),
      ))
  )
    return;
  if (entry.discardAt !== discardAt(quote, updatedAt)) return;
  return {
    updatedAt,
    data: quote && {
      ...quote,
      needsRefresh: entry.failed === true,
      url: openSeaUrl(label),
    },
  };
}

export async function readQuotes(id: string, label: string) {
  const db = await database();
  const store = db.transaction(STORE).objectStore(STORE);
  const read = (side: MarketSide) =>
    new Promise<ReturnType<typeof decode>>((resolve) => {
      const key = id + ":" + side;
      const request = store.get(key);
      request.onsuccess = () =>
        resolve(decode(request.result, key, label, Date.now()));
      request.onerror = () => resolve(undefined);
    });
  const reads = Promise.all([read("listings"), read("offers")] as const);
  const results = await reads;
  cleanup(db, Date.now());
  return results;
}

// Use the same high-resolution time base across tabs for requests within one millisecond.
export function dispatchTime() {
  return performance.timeOrigin + performance.now();
}

// null confirms absence, undefined records a failed (never cancelled) request.
export async function writeQuote(
  id: string,
  side: MarketSide,
  value: MarketQuote | null | undefined,
  updatedAt: number,
  dispatchedAt = updatedAt,
) {
  try {
    const db = await database();
    const key = id + ":" + side;
    // Compare dispatch times inside the transaction, never network completion times.
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    const request = store.get(key);
    request.onsuccess = () => {
      const previous: Entry | undefined = request.result;
      const last = previous?.dispatchedAt ?? previous?.updatedAt;
      if (
        last !== undefined &&
        last > dispatchedAt &&
        last <= Math.max(Date.now(), dispatchTime())
      )
        return;
      if (value === undefined) {
        // A failure invalidates absence. Keep the original price and age for fallback.
        // Even without a price, retain ordering until older in-flight requests settle.
        if (previous?.quote && previous.discardAt > Date.now()) {
          store.put({ ...previous, dispatchedAt, failed: true });
        } else {
          const failed: Entry = {
            key,
            dispatchedAt,
            updatedAt,
            quote: null,
            failed: true,
            discardAt: updatedAt + CLEANUP_INTERVAL,
          };
          store.put(failed);
        }
        return;
      }
      const quote = value && { ...value, url: undefined };
      const entry: Entry = {
        key,
        quote,
        dispatchedAt,
        confirmedEmpty: quote === null,
        updatedAt,
        discardAt: discardAt(quote, updatedAt),
      };
      if (entry.discardAt > Date.now()) store.put(entry);
    };
    await new Promise<void>((resolve) => {
      tx.oncomplete = tx.onabort = () => resolve();
    });
  } catch {
    // Storage is optional. A failed write must not invalidate a successful API response.
  }
}
