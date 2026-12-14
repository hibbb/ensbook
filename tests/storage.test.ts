import { beforeEach, expect, it, vi } from "vitest";
import type { EnsBookBackup } from "../src/types/backup";
import * as firstTab from "../src/services/storage/userStore";

let values: Map<string, string>;
const key = "ensbook_user_data_v3";
beforeEach(() => {
  values = new Map();
  let queue = Promise.resolve();
  vi.stubGlobal("window", new EventTarget());
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
  vi.stubGlobal("navigator", {
    locks: {
      request: (_: string, run: () => void) => {
        const result = queue.then(run);
        queue = result.catch(() => {});
        return result;
      },
    },
  });
});

it("merges changes from two tab instances without waiting for a storage event", async () => {
  vi.resetModules();
  const secondTab = await import("../src/services/storage/userStore");
  firstTab.getFullUserData();
  secondTab.getFullUserData();
  await Promise.all([
    firstTab.bulkAddToHome(["alpha"]),
    secondTab.bulkAddToHome(["beta"]),
    firstTab.updateDomainMeta("alpha", { memo: "my note" }),
    secondTab.updateDomainMeta("alpha", { level: 2 }),
    secondTab.updateSettings({ myCollectionSource: "beta" }),
  ]);
  const saved = firstTab.getBackupData();
  expect(saved.homeList).toEqual(["alpha", "beta"]);
  expect(saved.metadata.alpha).toMatchObject({ memo: "my note", level: 2 });
  expect(saved.settings.myCollectionSource).toBe("beta");
});

it("normalizes imported labels and preserves notes when a home entry is removed", async () => {
  const backup: EnsBookBackup = {
    ...firstTab.getFullUserData(),
    source: "ENSBook",
    homeList: ["ALICE.eth", "alice"],
    metadata: {
      "ALICE.eth": { memo: "hello", level: 0, createdAt: 1, updatedAt: 1 },
    },
  };
  await firstTab.importUserData(backup, "overwrite");
  expect(firstTab.getFullUserData().homeList).toEqual(["alice"]);
  await firstTab.bulkRemoveFromHome(["alice"]);
  expect(firstTab.getBackupData().homeList).toEqual([]);
  expect(firstTab.getBackupData().metadata.alice.memo).toBe("hello");
});

it("rejects a malformed overwrite before replacing any user data", async () => {
  await firstTab.bulkAddToHome(["alpha"]);
  const before = values.get(key);
  const backup = {
    ...firstTab.getFullUserData(),
    source: "ENSBook",
    settings: { myCollectionSource: { length: 1 } },
  };
  expect(() =>
    firstTab.importUserData(backup as unknown as EnsBookBackup, "overwrite"),
  ).toThrow();
  expect(values.get(key)).toBe(before);
});

it("keeps corrupt data intact on automatic writes and on failed recovery", async () => {
  values.set(key, "{");
  expect(firstTab.getFullUserData().homeList).toEqual([]);
  await expect(firstTab.bulkAddToHome(["new"])).rejects.toThrow();
  expect(() => firstTab.getBackupData()).toThrow();
  const storage = globalThis.localStorage;
  vi.spyOn(storage, "setItem").mockImplementationOnce(() => {
    throw new Error("Quota exceeded");
  });
  await expect(firstTab.resetUserCustomData()).rejects.toThrow();
  expect(values.get(key)).toBe("{");
  await firstTab.resetUserCustomData();
  expect(firstTab.getBackupData().homeList).toEqual([]);
});

it("loads V2 preferences, keeps Mine-only backups and removes event subscriptions", async () => {
  values.set(
    "ensbook_user_data_v2",
    JSON.stringify({
      version: 2,
      homeList: [],
      metadata: {},
      settings: { myCollectionSource: "alpha" },
      viewStates: {
        collections: {
          "collection-999": { sort: { field: "label", direction: "desc" } },
        },
      },
    }),
  );
  expect(firstTab.getBackupData().settings.myCollectionSource).toBe("alpha");
  expect(
    firstTab.getBackupData().viewStates["collection-999"].sort?.field,
  ).toBe("label");
  const listener = vi.fn();
  const unsubscribe = firstTab.subscribeUserData(listener);
  await firstTab.updateSettings({ mineAsHomepage: true });
  unsubscribe();
  await firstTab.updateSettings({ mineAsHomepage: false });
  expect(listener).toHaveBeenCalledTimes(1);
  expect(firstTab.getBackupData().version).toBe(3);
});

it("preserves invalid historical names while reading and appending valid names", async () => {
  const invalid = "old\u200dname";
  const invalidNote = "note\u200donly";
  const meta = { memo: "keep this note", level: 2, createdAt: 1, updatedAt: 1 };
  values.set(
    key,
    JSON.stringify({
      ...firstTab.getFullUserData(),
      homeList: ["alpha", invalid],
      metadata: { [invalid]: meta, [invalidNote]: meta },
    }),
  );
  expect(firstTab.getFullUserData().homeList).toEqual(["alpha", invalid]);
  await expect(firstTab.bulkAddToHome(["bravo"])).resolves.toEqual({
    added: 1,
    skipped: 0,
  });
  const backup = firstTab.getBackupData();
  expect(backup.homeList).toEqual(["alpha", invalid, "bravo"]);
  expect(backup.metadata[invalid]).toEqual(meta);
  expect(backup.metadata[invalidNote]).toEqual(meta);
  await firstTab.importUserData({ ...backup, source: "ENSBook" }, "overwrite");
  expect(firstTab.getBackupData().metadata[invalid]).toEqual(meta);

  const before = values.get(key);
  await expect(firstTab.bulkAddToHome(["new\u200dname"])).resolves.toEqual({
    added: 0,
    skipped: 1,
  });
  expect(values.get(key)).toBe(before);
});

it("cleans only empty non-home metadata on a successful write and preserves unknown fields", async () => {
  const empty = { memo: "", level: 0, createdAt: 1, updatedAt: 2 };
  const note = { ...empty, memo: "my note" };
  const level = { ...empty, level: 2 };
  const unknown = { ...empty, legacyNote: "preserve this data" };
  const metadata = {
    homepage: empty,
    unused: empty,
    "bad\u200dname": empty,
    note,
    level,
    whitespace: { ...empty, memo: " " },
    invisible: { ...empty, memo: "\u200d" },
    "saved\u200dnote": note,
    unknown,
  };
  const original = JSON.stringify({
    ...firstTab.getFullUserData(),
    homeList: ["homepage"],
    metadata,
  });
  values.set(key, original);
  expect(firstTab.getBackupData().metadata.unused).toEqual(empty);
  expect(firstTab.getBackupData().metadata.unknown).toEqual(unknown);
  expect(values.get(key)).toBe(original);

  vi.spyOn(localStorage, "setItem").mockImplementationOnce(() => {
    throw new Error("Quota exceeded");
  });
  await expect(firstTab.updateSettings({ locale: "zh" })).rejects.toThrow();
  expect(values.get(key)).toBe(original);
  expect(firstTab.getFullUserData().metadata.unused).toEqual(empty);

  await firstTab.updateSettings({ locale: "zh" });
  expect(firstTab.getBackupData().metadata).toEqual({
    homepage: empty,
    note,
    level,
    whitespace: metadata.whitespace,
    invisible: metadata.invisible,
    "saved\u200dnote": note,
    unknown,
  });
  const persisted = JSON.parse(values.get(key)!);
  expect(persisted.metadata.unknown).toEqual(unknown);
  await firstTab.bulkRemoveFromHome(["homepage"]);
  expect(firstTab.getBackupData().metadata.homepage).toBeUndefined();
});

it("cleans imported metadata after merging the final home list", async () => {
  await firstTab.bulkAddToHome(["homepage"]);
  const empty = { memo: "", level: 0, createdAt: 1, updatedAt: 1 };
  const backup: EnsBookBackup = {
    ...firstTab.getBackupData(),
    source: "ENSBook",
    homeList: [],
    metadata: { homepage: empty, unused: empty },
  };
  await firstTab.importUserData(backup, "merge");
  expect(firstTab.getBackupData().metadata).toEqual({ homepage: empty });
  await firstTab.importUserData(backup, "overwrite");
  expect(firstTab.getBackupData().metadata).toEqual({});
});

it.each([2, 3])(
  "merges complementary V%i aliases without rewriting storage on read",
  async (version) => {
    const storageKey = version === 2 ? "ensbook_user_data_v2" : key;
    const raw = JSON.stringify({
      version,
      homeList: ["ALICE.eth", "alice", "bravo"],
      metadata: {
        "ALICE.eth": { level: 2, createdAt: 4, updatedAt: 6, legacy: "keep" },
        alice: { memo: "my note", createdAt: 3, updatedAt: 5 },
        ALICE: {},
      },
    });
    values.set(storageKey, raw);
    expect(firstTab.getFullUserData().homeList).toEqual(["alice", "bravo"]);
    expect(values.get(storageKey)).toBe(raw);
    await firstTab.bulkAddToHome(["charlie"]);
    const saved = firstTab.getBackupData();
    expect(saved.metadata.alice).toEqual({
      memo: "my note",
      level: 2,
      createdAt: 3,
      updatedAt: 6,
      legacy: "keep",
    });
    expect(saved.metadataConflicts).toBeUndefined();
    expect(saved.homeList).toEqual(["alice", "bravo", "charlie"]);
  },
);

it("keeps conflicting original entries through edits, reload, export and repeated imports", async () => {
  const metadata = {
    "ALICE.eth": { memo: "new", level: 1, updatedAt: 20 },
    alice: { memo: "old", level: 3, updatedAt: 10 },
    "BOB.eth": { legacy: { text: "first" } },
    bob: { legacy: { text: "second" } },
  };
  const raw = JSON.stringify({ version: 3, homeList: ["alice"], metadata });
  values.set(key, raw);
  const current = firstTab.getBackupData();
  expect(current.metadata.alice).toMatchObject({ memo: "new", level: 1 });
  expect(current.metadata.bob).toMatchObject({ legacy: { text: "second" } });
  expect(values.get(key)).toBe(raw);
  await firstTab.updateDomainMeta("alice", { memo: "edited" });
  vi.resetModules();
  const secondTab = await import("../src/services/storage/userStore");
  const backup = JSON.parse(
    JSON.stringify({ ...secondTab.getBackupData(), source: "ENSBook" }),
  );
  await firstTab.importUserData(backup, "overwrite");
  await firstTab.importUserData(backup, "merge");
  const restored = firstTab.getBackupData();
  expect(restored.metadata.alice.memo).toBe("edited");
  expect(restored.metadataConflicts).toHaveLength(4);
  expect(Object.fromEntries(restored.metadataConflicts!)).toEqual(metadata);
});

it("offers exact raw recovery without permitting writes over corrupt data", async () => {
  values.set(key, "{broken");
  expect(firstTab.getRawUserData()).toBe("{broken");
  await expect(firstTab.bulkAddToHome(["valid"])).rejects.toThrow();
  expect(values.get(key)).toBe("{broken");
});

it("isolates invalid lookup labels from valid names and duplicates", async () => {
  await firstTab.bulkAddToHome(["existing"]);
  const labels = [
    "valid",
    "old\u200dname",
    "VALID.eth",
    "existing",
    "sub.name.eth",
    "other",
  ];
  await expect(firstTab.bulkAddToHome(labels)).resolves.toEqual({
    added: 2,
    skipped: 2,
  });
  expect(firstTab.getBackupData().homeList).toEqual([
    "existing",
    "valid",
    "other",
  ]);
  expect(Object.keys(firstTab.getBackupData().metadata)).toEqual([
    "existing",
    "valid",
    "other",
  ]);
  const before = values.get(key);
  vi.spyOn(localStorage, "setItem").mockImplementationOnce(() => {
    throw new Error("Quota exceeded");
  });
  await expect(
    firstTab.bulkAddToHome(["new", "bad\u200dlabel"]),
  ).rejects.toThrow("Quota exceeded");
  expect(values.get(key)).toBe(before);
});

it("merges distinct archives without letting them overwrite later edits", async () => {
  const old = { memo: "first", level: 1, createdAt: 1, updatedAt: 2 };
  const newer = { ...old, level: 2 };
  const original: EnsBookBackup = {
    ...firstTab.getFullUserData(),
    source: "ENSBook",
    metadata: { ALICE: old, alice: newer },
  };
  await firstTab.importUserData(original, "overwrite");
  expect(firstTab.getBackupData().metadata.alice.level).toBe(2);
  await firstTab.updateDomainMeta("alice", { level: 3 });
  await firstTab.importUserData(
    {
      ...original,
      metadata: { bob: old, BOB: newer },
    },
    "merge",
  );
  expect(firstTab.getBackupData().metadataConflicts).toHaveLength(4);
  expect(firstTab.getBackupData().metadata.alice.level).toBe(3);
  const before = values.get(key);
  expect(() =>
    firstTab.importUserData(
      {
        ...original,
        metadataConflicts: [["alice", null]],
      } as unknown as EnsBookBackup,
      "overwrite",
    ),
  ).toThrow();
  expect(values.get(key)).toBe(before);
  await firstTab.importUserData({ ...original, metadata: {} }, "overwrite");
  expect(firstTab.getBackupData().metadataConflicts).toBeUndefined();
});
