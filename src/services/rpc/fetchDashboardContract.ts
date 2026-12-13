import {
  BaseError,
  ContractFunctionRevertedError,
  isAddressEqual,
  parseAbi,
  zeroAddress,
  type Address,
} from "viem";
import {
  ENS_V2_MAINNET as deployments,
  MAINNET_CONTRACTS,
} from "../../config/contracts";
import { createDashboardClient } from "./dashboardClient";
import type {
  DashboardContractField,
  DashboardTarget,
} from "./fetchDashboardAddress";

type Classification =
  | "standard"
  | "migration"
  | "legacy"
  | "custom"
  | "unknownImplementation"
  | "unverified";

const registryAbi = parseAbi([
  "function getResolver(string label) view returns (address)",
  "function getSubregistry(string label) view returns (address)",
]);

const factoryAbi = parseAbi([
  "function verifyContract(address proxy) view returns (address implementation)",
  "error VerificationFailed(address proxy)",
]);

function isFactoryRejection(error: unknown, address: Address) {
  const reverted =
    error instanceof BaseError
      ? error.walk((cause) => cause instanceof ContractFunctionRevertedError)
      : undefined;
  return (
    reverted instanceof ContractFunctionRevertedError &&
    reverted.data?.errorName === "VerificationFailed" &&
    typeof reverted.data.args?.[0] === "string" &&
    reverted.data.args[0].toLowerCase() === address.toLowerCase()
  );
}

export async function fetchDashboardContract(
  target: DashboardTarget,
  field: DashboardContractField,
  signal: AbortSignal,
): Promise<{ address: Address | null; classification?: Classification }> {
  signal.throwIfAborted();
  if (!target.fields.includes(field))
    throw new Error("Inapplicable dashboard field");
  const request = AbortSignal.any([signal, AbortSignal.timeout(10_000)]);
  const blockNumber = BigInt(target.blockNumber);
  const client = createDashboardClient(request, blockNumber);
  const resolver = field === "v2Resolver";
  let address: Address;
  try {
    address = await client.readContract({
      address: MAINNET_CONTRACTS.ENS_V2_ETH_REGISTRY,
      abi: registryAbi,
      functionName: resolver ? "getResolver" : "getSubregistry",
      args: [target.name.slice(0, -".eth".length)],
      blockNumber,
    });
    request.throwIfAborted();
  } catch {
    signal.throwIfAborted();
    throw new Error("Dashboard contract lookup failed");
  }

  if (address === zeroAddress) return { address: null };
  if (
    resolver &&
    [deployments.v1Mirror, deployments.publicResolverV2].some((known) =>
      isAddressEqual(known, address),
    )
  ) {
    return { address, classification: "migration" };
  }

  try {
    const factories = [
      deployments.resolverFactory,
      deployments.registryFactory,
    ] as const;
    const verification = await client.multicall({
      contracts: factories.map((factory) => ({
        address: factory,
        abi: factoryAbi,
        functionName: "verifyContract" as const,
        args: [address] as const,
      })),
      blockNumber,
      allowFailure: true,
    });
    request.throwIfAborted();
    for (const [index, result] of verification.entries()) {
      if (result.status !== "success" || result.result === zeroAddress)
        continue;
      const factory = factories[index];
      const implementation = result.result.toLowerCase();
      if (!resolver && implementation === deployments.wrapperRegistry)
        return { address, classification: "migration" };
      if (!resolver && implementation === deployments.legacyUserRegistry)
        return { address, classification: "legacy" };
      const expected = resolver
        ? deployments.permissionedResolver
        : deployments.userRegistry;
      if (implementation !== expected)
        return { address, classification: "unknownImplementation" };
      const defaultFactory = resolver
        ? deployments.resolverFactory
        : deployments.registryFactory;
      return {
        address,
        classification: factory === defaultFactory ? "standard" : "custom",
      };
    }
    if (
      verification.length === factories.length &&
      verification.every(
        (result) =>
          result.status === "failure" &&
          isFactoryRejection(result.error, address),
      )
    ) {
      return { address, classification: "custom" };
    }
  } catch {
    signal.throwIfAborted();
  }
  return { address, classification: "unverified" };
}
