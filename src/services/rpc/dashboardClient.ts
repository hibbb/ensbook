import {
  createPublicClient,
  http,
  isHex,
  numberToHex,
  type CcipRequestParameters,
  type Transport,
} from "viem";
import { mainnet } from "viem/chains";
import { mainnetRpcUrl } from "../../utils/client";

// Viem verifies CCIP responses, but its default gateway fetch does not take
// the RPC transport's AbortSignal. Share one deadline across all attempts.
async function requestGateway(
  { urls, data, sender }: CcipRequestParameters,
  signal: AbortSignal,
) {
  for (const template of urls) {
    signal.throwIfAborted();
    try {
      const url = new URL(
        template
          .replace("{sender}", sender.toLowerCase())
          .replace("{data}", data),
      );
      if (url.protocol !== "https:") continue;
      const get = template.includes("{data}");
      const response = await fetch(url, {
        signal,
        credentials: "omit",
        referrerPolicy: "no-referrer",
        method: get ? "GET" : "POST",
        headers: get ? undefined : { "Content-Type": "application/json" },
        body: get ? undefined : JSON.stringify({ data, sender }),
      });
      if (!response.ok) continue;
      const value = response.headers
        .get("content-type")
        ?.startsWith("application/json")
        ? (await response.json()).data
        : await response.text();
      if (isHex(value)) return value;
    } catch {
      signal.throwIfAborted();
    }
  }
  throw new Error("ENS gateway lookup failed");
}

// Viem 2.46 defaults CCIP callback eth_call to latest even for a pinned lookup.
// Scope both the block and cancellation to this request, never the table client.
export function createDashboardClient(
  signal: AbortSignal,
  blockNumber: bigint,
) {
  const transport: Transport = (options) => {
    const rpc = http(mainnetRpcUrl, {
      fetchOptions: { signal },
      retryCount: 0,
    })(options);
    return {
      ...rpc,
      request(args, requestOptions) {
        const { method, params } = args;
        if (
          method === "eth_call" &&
          Array.isArray(params) &&
          params[1] === "latest"
        ) {
          return rpc.request(
            {
              method,
              params: [params[0], numberToHex(blockNumber), ...params.slice(2)],
            },
            requestOptions,
          );
        }
        return rpc.request(args, requestOptions);
      },
    };
  };
  return createPublicClient({
    chain: mainnet,
    ccipRead: { request: (parameters) => requestGateway(parameters, signal) },
    transport,
  });
}
