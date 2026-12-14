import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import { ENS_RECORDS_QUERY_VERSION } from "../src/config/constants";
import { groupDeletionTargets } from "../src/components/NameTable/utils";
import { useNameRecords } from "../src/hooks/useEnsData";
import { createNameRecord } from "../src/utils/nameRecords";
import type { NameRecord } from "../src/types/ensNames";

vi.mock("../src/config/env", () => ({ SUBGRAPH_URL: undefined }));
vi.mock("../src/services/rpc/fetchNameRecords", () => ({}));
vi.mock("../src/services/graph/fetchNameRecords", () => ({}));
// Supply the browser store snapshot when rendering the hook without a DOM.
vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();
  return {
    ...react,
    useSyncExternalStore: (subscribe, get, server) =>
      react.useSyncExternalStore(subscribe, get, server ?? get),
  } satisfies typeof react;
});

function renderRow(client: QueryClient, names: string[]) {
  let row: NameRecord;
  function Probe() {
    row = useNameRecords(names).data[0];
    return null;
  }
  renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(Probe)),
  );
  return row!;
}

it("does not revive a failed batch's cached availability on the same page or when appending names", async () => {
  const client = new QueryClient();
  const labels = ["alpha"];
  const queryKey = ["name-records", labels, ENS_RECORDS_QUERY_VERSION];
  const available: NameRecord = {
    ...createNameRecord("alpha", "rpc"),
    blockNumber: "100",
    status: "Available",
    registrationEligibility: "eligible",
    v2State: "absent",
  };
  try {
    client.setQueryData(
      ["name-records", ["alpha", "charlie"], ENS_RECORDS_QUERY_VERSION],
      [{ ...available, blockNumber: "99" }],
    );
    client.setQueryData(queryKey, [available]);
    expect(renderRow(client, labels)).toMatchObject({
      status: "Available",
      registrationEligibility: "eligible",
    });
    await expect(
      client.fetchQuery({
        queryKey,
        retry: false,
        queryFn: async () => {
          throw new Error("RPC unavailable");
        },
      }),
    ).rejects.toThrow("RPC unavailable");
    expect(client.getQueryData(queryKey)).toEqual([available]);
    for (const names of [labels, ["alpha", "bravo"]]) {
      expect(renderRow(client, names)).toMatchObject({
        status: "Unknown",
        registrationEligibility: "unknown",
        stale: true,
      });
    }
    client.setQueryData(queryKey, [{ ...available, blockNumber: "101" }]);
    expect(renderRow(client, labels)).toMatchObject({
      status: "Available",
      registrationEligibility: "eligible",
    });
  } finally {
    client.clear();
  }
});

it("displays the cached V2 owner while a different list loads without enabling owner-based deletion", () => {
  const client = new QueryClient();
  const owner = "0x0000000000000000000000000000000000000001";
  const record: NameRecord = {
    ...createNameRecord("alpha", "rpc"),
    blockNumber: "100",
    status: "Active",
    protocol: "v2",
    owner,
  };
  try {
    const labels = ["alpha"];
    client.setQueryData(
      ["name-records", labels, ENS_RECORDS_QUERY_VERSION],
      [record],
    );
    const cached = renderRow(client, ["alpha", "bravo"]);
    expect(cached.owner).toBe(owner);
    expect(groupDeletionTargets([cached], [owner]).length.size).toBe(0);
    const current = renderRow(client, labels);
    expect(groupDeletionTargets([current], [owner]).protocol.get("v2")).toEqual(
      labels,
    );
  } finally {
    client.clear();
  }
});
