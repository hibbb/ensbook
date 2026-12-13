import { expect, it, vi } from "vitest";
import {
  decodeFunctionData,
  encodeAbiParameters,
  encodeErrorResult,
  encodeFunctionResult,
  getAddress,
  parseAbi,
  zeroAddress,
  type Address,
  type Hex,
} from "viem";
import {
  ENS_V2_MAINNET as deployments,
  MAINNET_CONTRACTS,
} from "../src/config/contracts";
import { dashboardTarget } from "../src/hooks/useDashboardAddresses";
import { fetchDashboardContract } from "../src/services/rpc/fetchDashboardContract";
import type { DashboardContractField } from "../src/services/rpc/fetchDashboardAddress";
import { createNameRecord } from "../src/utils/nameRecords";

const proxy: Address = "0x1111111111111111111111111111111111111111";
const unknown: Address = "0x2222222222222222222222222222222222222222";
const now = 2_000_000_000;
const target = dashboardTarget(
  {
    ...createNameRecord("example", "rpc"),
    status: "Active",
    protocol: "v2",
    v2State: "registered",
    tokenId: "5",
    owner: proxy,
    expiryTime: now + 3600,
    blockNumber: "25000000",
  },
  now,
)!;

const read = (field: DashboardContractField) =>
  fetchDashboardContract(target, field, new AbortController().signal);
const word = (address: Address) =>
  encodeAbiParameters([{ type: "address" }], [address]);
const rpc = (result: Hex) => Response.json({ jsonrpc: "2.0", id: 1, result });
const multicallAbi = parseAbi([
  "function aggregate3((address target, bool allowFailure, bytes callData)[] calls) payable returns ((bool success, bytes returnData)[])",
]);
const factoryAbi = parseAbi([
  "error VerificationFailed(address proxy)",
  "function verifyContract(address proxy) view returns (address)",
]);
const reject = {
  success: false,
  returnData: encodeErrorResult({
    abi: factoryAbi,
    errorName: "VerificationFailed",
    args: [proxy],
  }),
};
const implementation = (address: Address) => ({
  success: true,
  returnData: word(address),
});
const verification = (...results: { success: boolean; returnData: Hex }[]) =>
  rpc(encodeFunctionResult({ abi: multicallAbi, result: results }));

it("reads the directly configured ENS V2 pointer and skips verification when absent or a known migration resolver", async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(rpc(word(zeroAddress)))
    .mockResolvedValueOnce(rpc(word(deployments.publicResolverV2)));
  vi.stubGlobal("fetch", fetch);
  expect(await read("subregistry")).toEqual({ address: null });
  expect(await read("v2Resolver")).toEqual({
    address: getAddress(deployments.publicResolverV2),
    classification: "migration",
  });
  expect(fetch).toHaveBeenCalledTimes(2);
  const abi = parseAbi([
    "function getResolver(string label) view returns (address)",
    "function getSubregistry(string label) view returns (address)",
  ]);
  for (const [index, functionName] of [
    "getSubregistry",
    "getResolver",
  ].entries()) {
    const [{ to, data }, block] = JSON.parse(
      fetch.mock.calls[index][1].body,
    ).params;
    expect(to).toBe(MAINNET_CONTRACTS.ENS_V2_ETH_REGISTRY);
    expect(block).toBe("0x17d7840");
    expect(decodeFunctionData({ abi, data })).toEqual({
      functionName,
      args: ["example"],
    });
  }
});

it.each([
  [
    "v2Resolver",
    implementation(deployments.permissionedResolver),
    reject,
    "standard",
  ],
  ["subregistry", reject, implementation(deployments.userRegistry), "standard"],
  [
    "subregistry",
    implementation(deployments.wrapperRegistry),
    reject,
    "migration",
  ],
  [
    "subregistry",
    reject,
    implementation(deployments.legacyUserRegistry),
    "legacy",
  ],
  ["v2Resolver", implementation(unknown), reject, "unknownImplementation"],
  [
    "v2Resolver",
    reject,
    implementation(deployments.permissionedResolver),
    "custom",
  ],
  ["v2Resolver", reject, reject, "custom"],
  ["v2Resolver", reject, { success: false, returnData: "0x" }, "unverified"],
] satisfies [
  DashboardContractField,
  { success: boolean; returnData: Hex },
  { success: boolean; returnData: Hex },
  string,
][])(
  "classifies %s by factory and current implementation as %s %s %s",
  async (field, resolverFactory, registryFactory, classification) => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(rpc(word(proxy)))
      .mockResolvedValueOnce(verification(resolverFactory, registryFactory));
    vi.stubGlobal("fetch", fetch);
    expect(await read(field)).toEqual({ address: proxy, classification });
    const [{ data }, block] = JSON.parse(fetch.mock.calls[1][1].body).params;
    expect(block).toBe("0x17d7840");
    const [calls] = decodeFunctionData({ abi: multicallAbi, data }).args;
    expect(calls.map((call) => call.target.toLowerCase())).toEqual([
      deployments.resolverFactory,
      deployments.registryFactory,
    ]);
    for (const call of calls)
      expect(
        decodeFunctionData({ abi: factoryAbi, data: call.callData }).args,
      ).toEqual([proxy]);
  },
);

it("preserves a known pointer if factory verification fails and reports RPC errors without leaking credentials", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(rpc(word(proxy)))
      .mockRejectedValue(new Error("private RPC URL")),
  );
  expect(await read("subregistry")).toEqual({
    address: proxy,
    classification: "unverified",
  });
  await expect(read("v2Resolver")).rejects.toThrow(
    /^Dashboard contract lookup failed$/,
  );
});
