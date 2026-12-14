import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, expect, it, vi } from "vitest";
import {
  encodeAbiParameters,
  encodeErrorResult,
  offchainLookupAbiItem,
  parseAbi,
  toFunctionSelector,
  zeroAddress,
  type Address,
} from "viem";
import { mainnet } from "viem/chains";
import { MAINNET_CONTRACTS } from "../src/config/contracts";
import {
  dashboardTarget,
  dashboardAddressOptions,
} from "../src/hooks/useDashboardAddresses";
import { fetchDashboardAddress } from "../src/services/rpc/fetchDashboardAddress";
import { createNameRecord } from "../src/utils/nameRecords";
import type { NameRecord } from "../src/types/ensNames";

// QueryObserver only installs refresh timers in browser mode.
vi.hoisted(() => vi.stubGlobal("window", {}));

const now = 2_000_000_000;
const owner = "0x1234567890123456789012345678901234567890";
const other = "0x2222222222222222222222222222222222222222";
const record: NameRecord = {
  ...createNameRecord("example", "rpc"),
  owner,
  blockNumber: "25000000",
  expiryTime: now + 1000,
  status: "Active",
  protocol: "v1",
  v1WrapperState: "unwrapped",
  v2State: "reserved",
};
const v2: NameRecord = {
  ...record,
  protocol: "v2",
  v2State: "registered",
  tokenId: "111",
  v1WrapperState: "unknown",
};
const target = dashboardTarget(record, now)!;
const word = (address: Address) =>
  encodeAbiParameters([{ type: "address" }], [address]);
const resolved = (address: Address) =>
  encodeAbiParameters(
    [{ type: "bytes" }, { type: "address" }],
    [word(address), other],
  );
const rpc = (result: string) =>
  Response.json({ jsonrpc: "2.0", id: 1, result });
const read = (field: "manager" | "resolver" | "ethAddress") =>
  fetchDashboardAddress(target, field, new AbortController().signal);

afterEach(() => vi.useRealTimers());

it("limits lookups to live and confirmed assets and never calls a wrapper the manager", () => {
  expect(target.fields).toEqual(["manager", "resolver", "ethAddress"]);
  expect(
    dashboardTarget({ ...record, v1WrapperState: "wrapped" }, now)?.fields,
  ).toEqual(["resolver", "ethAddress"]);
  expect(dashboardTarget(v2, now)?.fields).toEqual([
    "v2Resolver",
    "subregistry",
    "ethAddress",
  ]);
  for (const overrides of [
    { status: "Grace" },
    { status: "Unknown" },
    { status: "Premium" },
    { status: "Released" },
    { status: "Available" },
    { stale: true },
    { blockNumber: "" },
    { blockNumber: "missing" },
    { owner: null },
    { owner: zeroAddress },
    { expiryTime: now },
    { v1WrapperState: "unknown" },
    { protocol: "unknown" },
  ] as Partial<NameRecord>[]) {
    expect(dashboardTarget({ ...record, ...overrides }, now)).toBeNull();
  }
});

it("reads the V1 registry and Universal Resolver at the table block", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(rpc(word(other)))
    .mockResolvedValueOnce(rpc(word(zeroAddress)))
    .mockResolvedValueOnce(rpc(resolved(owner)));
  vi.stubGlobal("fetch", fetch);
  expect(await read("manager")).toBe(other);
  expect(await read("resolver")).toBeNull();
  expect(await read("ethAddress")).toBe(owner);
  const calls = fetch.mock.calls.map(
    ([, init]) => JSON.parse(init.body).params,
  );
  for (const [, block] of calls) expect(block).toBe("0x17d7840");
  for (const [index, fn] of ["owner", "resolver"].entries()) {
    expect(calls[index][0].to.toLowerCase()).toBe(
      MAINNET_CONTRACTS.ENS_REGISTRY.toLowerCase(),
    );
    expect(calls[index][0].data).toBe(
      toFunctionSelector(`${fn}(bytes32)`) + record.namehash.slice(2),
    );
  }
  expect(calls[2][0].to.toLowerCase()).toBe(
    mainnet.contracts.ensUniversalResolver.address,
  );
  expect(calls[2][0].data).toContain(record.namehash.slice(2));
});

it("rejects an inconsistent wrapper response and skips inapplicable reads", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(rpc(word(MAINNET_CONTRACTS.ENS_NAME_WRAPPER)));
  vi.stubGlobal("fetch", fetch);
  await expect(read("manager")).rejects.toThrow(
    "Dashboard address lookup failed",
  );
  await expect(
    fetchDashboardAddress(
      dashboardTarget(v2, now)!,
      "manager",
      new AbortController().signal,
    ),
  ).rejects.toThrow("Inapplicable");
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("distinguishes empty resolution from resolver, network and decoding failures", async () => {
  const abi = parseAbi([
    "error ResolverNotFound(bytes name)",
    "error ResolverError(bytes errorData)",
  ]);
  const revert = (errorName: "ResolverNotFound" | "ResolverError") =>
    Response.json({
      jsonrpc: "2.0",
      id: 1,
      error: {
        code: 3,
        message: "execution reverted",
        data: encodeErrorResult({ abi, errorName, args: ["0x00"] }),
      },
    });
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(rpc(resolved(zeroAddress)))
      .mockResolvedValueOnce(revert("ResolverNotFound"))
      .mockResolvedValueOnce(revert("ResolverError"))
      .mockRejectedValueOnce(new Error("secret endpoint"))
      .mockResolvedValueOnce(rpc("0x01")),
  );
  expect(await read("ethAddress")).toBeNull();
  expect(await read("ethAddress")).toBeNull();
  for (const field of ["ethAddress", "resolver", "manager"] as const)
    await expect(read(field)).rejects.toThrow(
      /^Dashboard address lookup failed$/,
    );
});

it("reuses a two-minute snapshot, isolates changed identities and evicts unused data", async () => {
  vi.useFakeTimers();
  const qc = new QueryClient();
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(rpc(resolved(owner)))
    .mockResolvedValueOnce(rpc(resolved(other)));
  vi.stubGlobal("fetch", fetch);
  const options = (r: NameRecord) =>
    dashboardAddressOptions(dashboardTarget(r, now)!, "ethAddress");
  const first = options(v2);
  const next = options({ ...v2, blockNumber: "25000001" });
  expect(await qc.fetchQuery(first)).toEqual({
    address: owner,
    blockNumber: v2.blockNumber,
  });
  vi.advanceTimersByTime(119_999);
  expect((await qc.fetchQuery(next)).address).toBe(owner);
  expect(fetch).toHaveBeenCalledTimes(1);
  for (const asset of [
    record,
    { ...v2, owner: other },
    { ...v2, tokenId: "112" },
    { ...v2, expiryTime: now + 1234 },
  ]) {
    expect(qc.getQueryData(options(asset).queryKey)).toBeUndefined();
  }
  vi.advanceTimersByTime(2);
  expect(await qc.fetchQuery(next)).toEqual({
    address: other,
    blockNumber: "25000001",
  });
  vi.advanceTimersByTime(900_001);
  expect(qc.getQueryData(first.queryKey)).toBeUndefined();
  qc.clear();
});

it("aborts outstanding RPC when the last dashboard subscriber leaves", async () => {
  const qc = new QueryClient();
  let request: AbortSignal | undefined;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_, init: RequestInit) =>
        new Promise((_, reject) => {
          request = init.signal!;
          request.addEventListener("abort", () => reject(request?.reason), {
            once: true,
          });
        }),
    ),
  );
  const options = dashboardAddressOptions(target, "manager");
  const observer = new QueryObserver(qc, options);
  const close = observer.subscribe(() => {});
  await vi.waitFor(() => expect(request?.aborted).toBe(false));
  close();
  expect(request?.aborted).toBe(true);
  expect(qc.getQueryData(options.queryKey)).toBeUndefined();
  qc.clear();
});

it("keeps CCIP callback verification on the same block and deadline", async () => {
  const lookup = encodeErrorResult({
    abi: [offchainLookupAbiItem],
    errorName: "OffchainLookup",
    args: [
      mainnet.contracts.ensUniversalResolver.address,
      ["https://example.invalid/{data}"],
      "0x1234",
      "0x11223344",
      "0x",
    ],
  });
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        jsonrpc: "2.0",
        id: 1,
        error: { code: 3, message: "execution reverted", data: lookup },
      }),
    )
    .mockResolvedValueOnce(Response.json({ data: "0xabcd" }))
    .mockResolvedValueOnce(rpc(resolved(other)));
  vi.stubGlobal("fetch", fetch);
  expect(await read("ethAddress")).toBe(other);
  const [first, gateway, callback] = fetch.mock.calls;
  expect(String(gateway[0])).toBe("https://example.invalid/0x1234");
  expect(gateway[1].signal).toBe(first[1].signal);
  expect(JSON.parse(callback[1].body).params[1]).toBe(
    JSON.parse(first[1].body).params[1],
  );
});

it("refreshes a mounted dashboard at the cache deadline using the latest table block", async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const fetch = vi.fn().mockResolvedValueOnce(rpc(resolved(other)));
  vi.stubGlobal("fetch", fetch);
  const options = (blockNumber: string) =>
    dashboardAddressOptions({ ...target, blockNumber }, "ethAddress");
  const first = options(target.blockNumber);
  client.setQueryData(first.queryKey, {
    address: owner,
    blockNumber: target.blockNumber,
  });
  await vi.advanceTimersByTimeAsync(90_000);
  const observer = new QueryObserver(client, first);
  const close = observer.subscribe(() => {});
  try {
    observer.setOptions(options("25000001"));
    await vi.advanceTimersByTimeAsync(29_999);
    observer.setOptions(options("25000002"));
    expect(fetch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1_001);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetch.mock.calls[0][1].body).params[1]).toBe("0x17d7842");
    expect(observer.getCurrentResult().data).toMatchObject({
      address: other,
      blockNumber: "25000002",
    });
    await vi.advanceTimersByTimeAsync(240_000);
    expect(fetch).toHaveBeenCalledTimes(1);
  } finally {
    close();
    client.clear();
  }
});

it("backs off a failed V2 refresh and retries against the latest block while mounted", async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const fetch = vi
    .fn()
    .mockRejectedValueOnce(new Error("RPC unavailable"))
    .mockResolvedValueOnce(rpc(word(zeroAddress)));
  vi.stubGlobal("fetch", fetch);
  const options = (blockNumber: string) =>
    dashboardAddressOptions(
      dashboardTarget({ ...v2, blockNumber }, now)!,
      "v2Resolver",
    );
  const first = options("25000000");
  client.setQueryData(first.queryKey, {
    address: owner,
    blockNumber: "25000000",
  });
  const observer = new QueryObserver(client, first);
  const close = observer.subscribe(() => {});
  try {
    // The snapshot expired while this block was still current.
    await vi.advanceTimersByTimeAsync(130_000);
    expect(fetch).not.toHaveBeenCalled();
    observer.setOptions(options("25000001"));
    await vi.advanceTimersByTimeAsync(1000);
    expect(observer.getCurrentResult()).toMatchObject({
      isError: true,
      data: { address: owner, blockNumber: "25000000" },
    });
    observer.setOptions(options("25000002"));
    await vi.advanceTimersByTimeAsync(119_999);
    expect(fetch).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(JSON.parse(fetch.mock.calls[1][1].body).params[1]).toBe("0x17d7842");
    expect(observer.getCurrentResult()).toMatchObject({
      isError: false,
      data: { address: null, blockNumber: "25000002" },
    });
  } finally {
    close();
    client.clear();
  }
});

it("stops automatic address reads for provisional ownership and after closing", async () => {
  vi.useFakeTimers();
  const client = new QueryClient();
  const fetch = vi.fn().mockResolvedValueOnce(rpc(word(other)));
  vi.stubGlobal("fetch", fetch);
  const options = dashboardAddressOptions(target, "manager");
  client.setQueryData(options.queryKey, {
    address: owner,
    blockNumber: "24999999",
  });
  const observer = new QueryObserver(client, options);
  const close = observer.subscribe(() => {});
  try {
    observer.setOptions({ ...options, enabled: false });
    await vi.advanceTimersByTimeAsync(130_000);
    expect(fetch).not.toHaveBeenCalled();
    observer.setOptions(options);
    await vi.advanceTimersByTimeAsync(1);
    expect(observer.getCurrentResult().data?.address).toBe(other);
    observer.setOptions(
      dashboardAddressOptions(
        { ...target, blockNumber: "25000001" },
        "manager",
      ),
    );
    close();
    await vi.advanceTimersByTimeAsync(130_000);
    expect(fetch).toHaveBeenCalledTimes(1);
  } finally {
    client.clear();
  }
});
