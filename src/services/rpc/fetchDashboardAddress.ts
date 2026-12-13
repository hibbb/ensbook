import {
  BaseError,
  ContractFunctionRevertedError,
  isAddress,
  zeroAddress,
  type Address,
  type Hex,
} from "viem";
import { ensRegistryAbi } from "../../abis";
import { MAINNET_CONTRACTS } from "../../config/contracts";
import { createDashboardClient } from "./dashboardClient";

type AddressField = "manager" | "resolver" | "ethAddress";
export type DashboardContractField = "v2Resolver" | "subregistry";
export type DashboardField = AddressField | DashboardContractField;

export interface DashboardTarget {
  name: string;
  namehash: Hex;
  blockNumber: string;
  owner: Address;
  contract: Address;
  tokenId: string;
  expiryTime: number;
  fields: DashboardField[];
}

export async function fetchDashboardAddress(
  target: DashboardTarget,
  field: AddressField,
  signal: AbortSignal,
) {
  signal.throwIfAborted();
  if (!target.fields.includes(field))
    throw new Error("Inapplicable dashboard field");
  const request = AbortSignal.any([signal, AbortSignal.timeout(10_000)]);
  const blockNumber = BigInt(target.blockNumber);
  const client = createDashboardClient(request, blockNumber);
  try {
    // Registry.owner is the manager only for an unwrapped V1 name.
    const value =
      field === "ethAddress"
        ? await client.getEnsAddress({
            name: target.name,
            blockNumber,
            strict: true,
          })
        : await client.readContract({
            abi: ensRegistryAbi,
            address: MAINNET_CONTRACTS.ENS_REGISTRY,
            functionName: field === "manager" ? "owner" : "resolver",
            args: [target.namehash],
            blockNumber,
          });
    request.throwIfAborted();
    if (value === null || value === zeroAddress) return null;
    if (
      !isAddress(value) ||
      (field === "manager" &&
        value.toLowerCase() ===
          MAINNET_CONTRACTS.ENS_NAME_WRAPPER.toLowerCase())
    )
      throw new Error("Invalid dashboard address");
    return value;
  } catch (error) {
    signal.throwIfAborted();
    // Non-strict viem also returns null on gateway and resolver failures.
    if (
      !request.aborted &&
      field === "ethAddress" &&
      error instanceof BaseError
    ) {
      const revert = error.walk(
        (e) => e instanceof ContractFunctionRevertedError,
      );
      if (
        revert instanceof ContractFunctionRevertedError &&
        revert.data?.errorName === "ResolverNotFound"
      )
        return null;
    }
    // Never expose transport errors containing the RPC URL.
    throw new Error("Dashboard address lookup failed");
  }
}
