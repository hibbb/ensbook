import type { Address } from "viem";
import { publicClient } from "./client";

export async function fetchPrimaryName(
  address: Address,
): Promise<string | null> {
  try {
    // Viem's Universal Resolver lookup verifies that the name resolves back to
    // this address. A missing/invalid primary name returns null.
    return await publicClient.getEnsName({ address });
  } catch {
    // A network failure must remain retryable, rather than being cached as
    // "no primary name". RPC error objects may contain the API key.
    throw new Error("ENS primary name lookup failed");
  }
}
