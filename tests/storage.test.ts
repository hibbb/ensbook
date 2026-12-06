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
  await expect(firstTab.bulkAddToHome(["bravo"])).resolves.toBe(1);
  const backup = firstTab.getBackupData();
  expect(backup.homeList).toEqual(["alpha", invalid, "bravo"]);
  expect(backup.metadata[invalid]).toEqual(meta);
  expect(backup.metadata[invalidNote]).toEqual(meta);
  await firstTab.importUserData({ ...backup, source: "ENSBook" }, "overwrite");
  expect(firstTab.getBackupData().metadata[invalid]).toEqual(meta);

  const before = values.get(key);
  await expect(firstTab.bulkAddToHome(["new\u200dname"])).rejects.toThrow();
  expect(values.get(key)).toBe(before);
});
