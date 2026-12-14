import type {
  EnsBookUserData,
  UserDomainMeta,
  PageViewState,
  UserSettings,
} from "../../types/userData";
import type { EnsBookBackup } from "../../types/backup";
import { MAX_MEMO_LENGTH } from "../../config/constants";
import { tryCanonicalLabel } from "../../utils/labels";
import { restoreFilterConfig } from "../../components/NameTable/utils";

const STORAGE_KEY = "ensbook_user_data_v3";
const LEGACY_KEY = "ensbook_user_data_v2";
const CHANGED = "ensbook-data-updated";

const defaults: EnsBookUserData = {
  version: 3,
  timestamp: 0,
  homeList: [],
  metadata: Object.create(null),
  viewStates: {},
  settings: {
    theme: "system",
    locale: "en",
    myCollectionSource: "",
    mineAsHomepage: false,
  },
};

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error("Invalid user data");
  return value as Record<string, unknown>;
}

function readSettings(value: unknown): UserSettings {
  const fields = { ...defaults.settings, ...object(value) };
  const { theme, locale, myCollectionSource, mineAsHomepage } = fields;
  if (
    !["system", "light", "dark"].includes(theme) ||
    !["zh", "en"].includes(locale) ||
    typeof myCollectionSource !== "string" ||
    typeof mineAsHomepage !== "boolean"
  ) {
    throw new Error("Invalid user settings");
  }
  return { theme, locale, myCollectionSource, mineAsHomepage };
}

function readView(value: unknown): PageViewState {
  const view = object(value);
  const result: PageViewState = {};
  if (view.sort) {
    const sort = object(view.sort) as Partial<
      NonNullable<PageViewState["sort"]>
    >;
    if (
      [null, "label", "length", "status", "owner", "registered", "level"].some(
        (f) => f === sort.field,
      ) &&
      [null, "asc", "desc"].some((d) => d === sort.direction)
    ) {
      result.sort = { field: sort.field!, direction: sort.direction! };
    }
  }
  if (view.filter) result.filter = restoreFilterConfig(object(view.filter));
  return result;
}

type MetadataEntries = NonNullable<EnsBookUserData["metadataConflicts"]>;
const knownFields = ["memo", "level", "createdAt", "updatedAt"];

function readMeta(storedMeta: Record<string, unknown>): UserDomainMeta {
  const {
    memo = "",
    level = 0,
    createdAt = 0,
    updatedAt = createdAt,
  } = storedMeta;
  if (
    typeof memo !== "string" ||
    typeof level !== "number" ||
    !Number.isInteger(level) ||
    level < 0 ||
    level > 3 ||
    typeof createdAt !== "number" ||
    !Number.isFinite(createdAt) ||
    typeof updatedAt !== "number" ||
    !Number.isFinite(updatedAt)
  ) {
    throw new Error("Invalid domain metadata");
  }
  return { ...storedMeta, memo, level, createdAt, updatedAt };
}

function uniqueEntries(entries: MetadataEntries) {
  return [
    ...new Map(entries.map((entry) => [JSON.stringify(entry), entry])).values(),
  ];
}

function readConflicts(value: unknown) {
  const conflicts: MetadataEntries = [];
  if (value === undefined) return conflicts;
  if (!Array.isArray(value)) throw new Error("Invalid metadata archive");
  for (const entry of value) {
    if (
      !Array.isArray(entry) ||
      entry.length !== 2 ||
      typeof entry[0] !== "string"
    )
      throw new Error("Invalid metadata archive");
    conflicts.push([entry[0], object(entry[1])]);
  }
  return conflicts;
}

function mergeAliases(label: string, entries: MetadataEntries) {
  // Prefer the newest non-empty value per field, then the canonical key.
  const sorted = entries
    .map(([key, item]) => ({ key, meta: readMeta(item) }))
    .sort(
      (a, b) =>
        b.meta.updatedAt - a.meta.updatedAt ||
        Number(b.key === label) - Number(a.key === label) ||
        (a.key < b.key ? -1 : 1),
    );

  const merged: UserDomainMeta & Record<string, unknown> = Object.assign(
    Object.create(null),
    sorted[0].meta,
  );
  let conflict = false;
  for (const { meta } of sorted.slice(1)) {
    if (
      (merged.memo && meta.memo && merged.memo !== meta.memo) ||
      (merged.level && meta.level && merged.level !== meta.level)
    ) {
      conflict = true;
    }
    merged.memo ||= meta.memo;
    merged.level ||= meta.level;
    if (
      meta.createdAt &&
      (!merged.createdAt || meta.createdAt < merged.createdAt)
    ) {
      merged.createdAt = meta.createdAt;
    }

    // Preserve extensions from older backups, including unfamiliar field names.
    for (const [field, value] of Object.entries(meta)) {
      if (knownFields.includes(field)) continue;
      if (!Object.hasOwn(merged, field)) merged[field] = value;
      else if (JSON.stringify(merged[field]) !== JSON.stringify(value))
        conflict = true;
    }
  }
  return { merged, conflict };
}

function readMetadata(raw: Record<string, unknown>) {
  const metadata: Record<string, UserDomainMeta> = Object.create(null);
  const conflicts = readConflicts(raw.metadataConflicts);
  const groups = new Map<string, MetadataEntries>();
  for (const [key, item] of Object.entries(object(raw.metadata))) {
    const label = tryCanonicalLabel(key) ?? key;
    const entries = groups.get(label) ?? [];
    entries.push([key, object(item)]);
    groups.set(label, entries);
  }

  for (const [label, entries] of groups) {
    if (entries.length === 1) {
      metadata[label] = readMeta(entries[0][1]);
      continue;
    }
    const { merged, conflict } = mergeAliases(label, entries);
    metadata[label] = merged;
    if (conflict) {
      for (const entry of entries) conflicts.push(entry);
    }
  }
  return conflicts.length
    ? { metadata, metadataConflicts: uniqueEntries(conflicts) }
    : { metadata };
}

function decode(value: unknown): EnsBookUserData {
  const raw = object(value);
  if (raw.version !== 2 && raw.version !== 3)
    throw new Error("Unsupported user data version");
  if (!Array.isArray(raw.homeList)) throw new Error("Invalid watchlist");
  const homeList = [
    ...new Set(
      raw.homeList.map((entry: unknown) => {
        if (typeof entry !== "string")
          throw new Error("Invalid watchlist entry");
        // Retain historical names rejected by current ENS rules for backup and recovery.
        return tryCanonicalLabel(entry) ?? entry;
      }),
    ),
  ];

  const views = object(raw.viewStates ?? {});
  const flatViews =
    raw.version === 2
      ? {
          ...(views.home ? { home: views.home } : {}),
          ...object(views.collections ?? {}),
        }
      : views;
  return {
    version: 3,
    timestamp: typeof raw.timestamp === "number" ? raw.timestamp : 0,
    homeList,
    ...readMetadata(raw),
    settings: readSettings(raw.settings ?? {}),
    viewStates: Object.fromEntries(
      Object.entries(flatViews).map(([key, view]) => [key, readView(view)]),
    ),
  };
}

let cachedRaw: string | null | undefined;
let cached = defaults;

export function getRawUserData() {
  return localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY);
}

function read(): EnsBookUserData {
  const raw = getRawUserData();
  if (raw !== cachedRaw) {
    const next = raw === null ? defaults : decode(JSON.parse(raw));
    cached = next;
    cachedRaw = raw;
  }
  return cached;
}

/** Rendering can recover from damaged storage. Writes always use the strict reader. */
export function getFullUserData(): EnsBookUserData {
  try {
    return read();
  } catch {
    return defaults;
  }
}

export const getBackupData = read;

export function subscribeUserData(listener: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY || e.key === LEGACY_KEY || e.key === null)
      listener();
  };
  window.addEventListener(CHANGED, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGED, listener);
    window.removeEventListener("storage", onStorage);
  };
}

// Use a serial read/write transaction as the mutex on browsers without Web Locks.
function withStorageLock<T>(operation: () => T): Promise<T> {
  if (navigator.locks) return navigator.locks.request(STORAGE_KEY, operation);
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("ensbook-write-lock", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("lock");
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const transaction = db.transaction("lock", "readwrite");
      let result: T;
      transaction.objectStore("lock").get(0).onsuccess = () => {
        try {
          result = operation();
        } catch (error) {
          transaction.abort();
          reject(error);
        }
      };
      transaction.oncomplete = () => {
        db.close();
        resolve(result);
      };
      transaction.onabort = () => {
        db.close();
        reject(transaction.error);
      };
    };
  });
}

function change<T>(edit: (draft: EnsBookUserData) => T, replace = false) {
  return withStorageLock(() => {
    const source = replace ? defaults : read();
    const draft = structuredClone(source);
    // ENS labels can coincide with inherited JavaScript property names.
    draft.metadata = Object.assign(Object.create(null), draft.metadata);
    const result = edit(draft);
    cleanEmptyMetadata(draft);
    draft.timestamp = Date.now();
    const raw = JSON.stringify(draft);
    localStorage.setItem(STORAGE_KEY, raw);
    cachedRaw = raw;
    cached = draft;
    window.dispatchEvent(new Event(CHANGED));
    return result;
  });
}

function emptyMeta(): UserDomainMeta {
  const now = Date.now();
  return { memo: "", level: 0, createdAt: now, updatedAt: now };
}

function cleanEmptyMetadata(data: EnsBookUserData) {
  const home = new Set(data.homeList);
  for (const [label, meta] of Object.entries(data.metadata)) {
    // Dates only serve home ordering once both user annotations are empty.
    if (
      !home.has(label) &&
      meta.memo === "" &&
      meta.level === 0 &&
      Object.keys(meta).every((field) => knownFields.includes(field))
    ) {
      delete data.metadata[label];
    }
  }
}

export const updateDomainMeta = (
  label: string,
  updates: Partial<Pick<UserDomainMeta, "memo" | "level">>,
) =>
  change((data) => {
    const meta = data.metadata[label] ?? emptyMeta();
    if (updates.memo !== undefined)
      meta.memo = updates.memo.trim().slice(0, MAX_MEMO_LENGTH);
    if (updates.level !== undefined) meta.level = updates.level;
    meta.updatedAt = Date.now();
    data.metadata[label] = meta;
  });

export async function bulkAddToHome(labels: string[]) {
  // Validate each lookup result before taking the write lock.
  const valid = new Set<string>();
  let skipped = 0;
  for (const raw of labels) {
    const label = tryCanonicalLabel(raw);
    if (label === null) skipped++;
    else valid.add(label);
  }
  if (!valid.size) return { added: 0, skipped };

  return change((data) => {
    const existing = new Set(data.homeList);
    let added = 0;
    for (const label of valid) {
      if (existing.has(label)) continue;
      data.homeList.push(label);
      const meta = data.metadata[label] ?? emptyMeta();
      meta.createdAt = meta.updatedAt = Date.now();
      data.metadata[label] = meta;
      added++;
    }
    return { added, skipped };
  });
}

export const bulkRemoveFromHome = (labels: string[] | "all") =>
  change((data) => {
    const removed = new Set(labels === "all" ? data.homeList : labels);
    data.homeList = data.homeList.filter((label) => !removed.has(label));
    if (labels === "all") delete data.viewStates.home;
  });

export const saveViewState = (key: string, updates: PageViewState) =>
  change((data) => {
    data.viewStates[key] = { ...data.viewStates[key], ...updates };
  });

export const getUserSettings = () => getFullUserData().settings;
export const getMyCollectionSource = () => getUserSettings().myCollectionSource;
export const updateSettings = (updates: Partial<UserSettings>) =>
  change((data) => {
    Object.assign(data.settings, updates);
    if (updates.myCollectionSource === "") delete data.viewStates.mine;
  });

export const importUserData = (
  backup: EnsBookBackup,
  mode: "merge" | "overwrite",
) => {
  const incoming = decode(backup);
  return change((data) => {
    Object.assign(data.metadata, incoming.metadata);
    if (incoming.metadataConflicts) {
      data.metadataConflicts = uniqueEntries([
        ...(data.metadataConflicts ?? []),
        ...incoming.metadataConflicts,
      ]);
    }
    data.homeList = [...new Set([...data.homeList, ...incoming.homeList])];
    data.viewStates = { ...data.viewStates, ...incoming.viewStates };
    data.settings = { ...data.settings, ...incoming.settings };
  }, mode === "overwrite");
};

export const resetUserCustomData = () => change(() => {}, true);
