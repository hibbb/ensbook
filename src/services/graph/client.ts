// src/services/graph/client.ts
import {
  ApolloClient,
  InMemoryCache,
  gql,
  HttpLink,
  type DocumentNode,
} from "@apollo/client";
import { SUBGRAPH_URL } from "../../config/env";

export interface GraphQLQueryCode {
  str: string;
  vars: Record<string, unknown>;
}

let apolloClientInstance: ApolloClient | null = null;

function getApolloClient(): ApolloClient {
  if (!apolloClientInstance) {
    apolloClientInstance = new ApolloClient({
      link: new HttpLink({ uri: SUBGRAPH_URL }),
      cache: new InMemoryCache(),
      queryDeduplication: false,
      defaultOptions: {
        query: { fetchPolicy: "network-only" },
        watchQuery: { fetchPolicy: "network-only" },
      },
    });
  }
  return apolloClientInstance!;
}

export async function queryData(
  queryCode: GraphQLQueryCode,
  signal?: AbortSignal,
): Promise<unknown> {
  const requestSignal = signal
    ? AbortSignal.any([signal, AbortSignal.timeout(10000)])
    : AbortSignal.timeout(10000);
  const operation =
    queryCode.str.match(/(?:query|mutation)\s+(\w+)/)?.[1] || "anonymous";
  try {
    if (!SUBGRAPH_URL) throw new Error("ENS subgraph is not configured");
    const client = getApolloClient();
    const queryDocument: DocumentNode = gql(queryCode.str);
    const queryResult = await client.query({
      query: queryDocument,
      variables: queryCode.vars,
      context: {
        fetchOptions: {
          signal: requestSignal,
        },
      },
    });
    return queryResult.data;
  } catch (error) {
    if (
      requestSignal.aborted &&
      requestSignal.reason?.name === "TimeoutError"
    ) {
      console.warn("GraphQL query timed out", { operation });
      throw new Error("ENS subgraph lookup timed out");
    }
    if (
      requestSignal.aborted ||
      (error instanceof Error && error.name === "AbortError")
    ) {
      throw new DOMException("ENS subgraph request cancelled", "AbortError");
    }
    // The Graph endpoint embeds the API key in its path; never log Apollo's
    // raw error object, which can include request URLs.
    console.error("GraphQL query failed", {
      operation,
      errorType: error instanceof Error ? error.name : "UnknownError",
    });
    throw new Error("ENS subgraph lookup failed");
  }
}
