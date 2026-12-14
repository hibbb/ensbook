// src/hooks/useEnsData.ts

import { useCallback, useMemo, useSyncExternalStore } from "react";
import {
  useQuery,
  useQueries,
  type UseQueryResult,
  useQueryClient,
  type RefetchOptions,
} from "@tanstack/react-query";
import { fetchNameHistory } from "../services/graph/fetchNameRecords";
import {
  fetchNameRecordsRPC,
  fetchNameOwnersRPC,
  type NameOwnership,
} from "../services/rpc/fetchNameRecords";
import { canonicalLabel } from "../utils/labels";
import { ENS_COLLECTIONS } from "../config/collections";
import { BATCH_CONFIG, ENS_RECORDS_QUERY_VERSION } from "../config/constants";
import { SUBGRAPH_URL } from "../config/env";
import {
  getFullUserData,
  subscribeUserData,
} from "../services/storage/userStore";
import {
  createNameRecord,
  retainFailedSnapshots,
  staleSnapshot,
  collectSnapshot,
  enrichHistory,
  previousNameOwnership,
} from "../utils/nameRecords";
import type { NameRecord } from "../types/ensNames";
import type { NameHistory } from "../services/graph/fetchNameRecords";

function normalizeLabels(labels: string[]) {
  return Array.from(
    new Set(
      labels.flatMap((raw) => {
        try {
          return [canonicalLabel(raw)];
        } catch {
          return [];
        }
      }),
    ),
  );
}

function useRecords(input: string[], scope: string[]) {
  const labels = useMemo(() => normalizeLabels(input), [input]);
  const queryClient = useQueryClient();

  // Reuse matching names when changing lists/pages, including after a failed
  // append request. Never store local placeholders as successful RPC results.
  const cachedRecords = useMemo(() => {
    const wanted = new Set(labels);
    const records = new Map<string, NameRecord>();
    const queries = [
      ...queryClient.getQueryCache().findAll({ queryKey: ["name-records"] }),
      ...queryClient
        .getQueryCache()
        .findAll({ queryKey: ["collection-records"] }),
    ].sort((a, b) => a.state.dataUpdatedAt - b.state.dataUpdatedAt);
    for (const query of queries) {
      const data = query.state.data as NameRecord[] | undefined;
      data?.forEach((record) => {
        if (!wanted.has(record.label)) return;
        // A failed refetch leaves the last successful data in the query cache.
        collectSnapshot(
          records,
          query.state.status === "error" ? staleSnapshot(record) : record,
          "placeholder",
        );
      });
    }
    return records;
  }, [labels, queryClient]);

  const cachedHistory = useMemo(() => {
    const history = new Map<string, NameHistory>();
    const wanted = new Set(labels);
    const queries = queryClient
      .getQueryCache()
      .findAll({ queryKey: ["name-history"] })
      .sort((a, b) => a.state.dataUpdatedAt - b.state.dataUpdatedAt);
    for (const query of queries) {
      const data = query.state.data as Map<string, NameHistory> | undefined;
      data?.forEach((entry, label) => {
        if (wanted.has(label)) history.set(label, entry);
      });
    }
    return history;
  }, [labels, queryClient]);

  const key = [...scope, labels, ENS_RECORDS_QUERY_VERSION];
  const rpc = useQuery<NameRecord[]>({
    queryKey: key,
    queryFn: async ({ signal }) => {
      const records = await fetchNameRecordsRPC(labels);
      signal.throwIfAborted();
      return retainFailedSnapshots(
        records,
        queryClient.getQueryData<NameRecord[]>(key) ?? [],
        cachedRecords,
      );
    },
    enabled: labels.length > 0,
    retry: 1,
    staleTime: 1000 * 30,
    refetchInterval: 1000 * 30,
    placeholderData: () => {
      // The cache scan already includes the previous list and its error state.
      const records = labels.flatMap((label) => cachedRecords.get(label) || []);
      return records.length ? records : undefined;
    },
  });

  const ownerRecords = useMemo(
    () =>
      rpc.data?.filter(
        (record) =>
          record.protocol === "v1" &&
          !record.stale &&
          record.blockNumber &&
          (record.status === "Active" || record.status === "Grace"),
      ) || [],
    [rpc.data],
  );
  const ownership = useQuery({
    queryKey: [
      "name-owners",
      ownerRecords.map((record) => [record.label, record.blockNumber]),
      ENS_RECORDS_QUERY_VERSION,
    ],
    queryFn: async ({ signal }) => {
      const owners = await fetchNameOwnersRPC(ownerRecords);
      signal.throwIfAborted();
      return owners;
    },
    enabled:
      rpc.isSuccess &&
      !rpc.isFetching &&
      !rpc.isPlaceholderData &&
      ownerRecords.length > 0,
    // A block is immutable. Refreshed lifecycle facts use a new block/key.
    staleTime: Infinity,
    retry: 1,
  });

  const records = useMemo(() => {
    const records = new Map(cachedRecords);
    rpc.data?.forEach((record) => records.set(record.label, record));
    return records;
  }, [cachedRecords, rpc.data]);

  const { currentOwners, previousOwners } = useMemo(() => {
    const currentOwners = new Map<string, NameOwnership>();
    const previousOwners = new Map<string, NameOwnership>();
    const addOwner = (entry: NameOwnership) => {
      const record = records.get(entry.label);
      if (record?.protocol !== "v1" || !record.blockNumber) return;
      if (record.blockNumber === entry.blockNumber) {
        currentOwners.set(entry.label, entry);
        return;
      }
      const previous = previousOwners.get(entry.label);
      const block = BigInt(entry.blockNumber);
      // Consider the newest earlier result, including one that found no owner.
      if (
        block < BigInt(record.blockNumber) &&
        (!previous || block >= BigInt(previous.blockNumber))
      ) {
        previousOwners.set(entry.label, entry);
      }
    };
    const cached = queryClient.getQueriesData<NameOwnership[]>({
      queryKey: ["name-owners"],
    });
    for (const [, entries] of cached) {
      entries?.forEach(addOwner);
    }
    ownership.data?.forEach(addOwner);
    return { currentOwners, previousOwners };
  }, [queryClient, records, ownership.data]);

  // History may also recover an unwrapped V1 grace holder. Slow history must
  // not delay lifecycle, direct RPC ownership, or registration eligibility.
  const historyBatches = useMemo(() => {
    const batches: string[][] = [];
    for (let i = 0; i < labels.length; i += BATCH_CONFIG.GRAPH_CHUNK_SIZE) {
      batches.push(labels.slice(i, i + BATCH_CONFIG.GRAPH_CHUNK_SIZE));
    }
    return batches;
  }, [labels]);
  const combineHistory = useCallback(
    (queries: UseQueryResult<Map<string, NameHistory>>[]) => {
      const data = new Map<string, NameHistory>();
      queries.forEach((query, index) => {
        for (const label of historyBatches[index]) {
          const entry = (query.data ?? cachedHistory).get(label);
          if (entry) data.set(label, entry);
        }
      });
      return { data, isError: queries.some((query) => query.isError) };
    },
    [historyBatches, cachedHistory],
  );
  const history = useQueries({
    queries: historyBatches.map((batch) => ({
      queryKey: ["name-history", batch, "mainnet-v2-schema-3"],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        fetchNameHistory(
          batch,
          AbortSignal.any([signal, AbortSignal.timeout(5000)]),
        ),
      enabled: !!SUBGRAPH_URL && rpc.isSuccess && !rpc.isPlaceholderData,
      staleTime: 30_000,
      refetchInterval: 30_000,
      retry: false,
    })),
    combine: combineHistory,
  });

  const metadata = useSyncExternalStore(
    subscribeUserData,
    () => getFullUserData().metadata,
  );
  const data = useMemo(() => {
    return labels.map((label) => {
      const snapshot = records.get(label) || createNameRecord(label);
      const base = rpc.isError ? staleSnapshot(snapshot) : snapshot;
      const owner = currentOwners.get(label);
      const record = enrichHistory(
        owner
          ? {
              ...base,
              owner: owner.owner,
              wrapped: owner.wrapped,
              v1WrapperState: owner.v1WrapperState,
            }
          : base,
        history.data.get(label),
      );
      // Edits made while a request is in flight remain authoritative locally.
      return {
        ...record,
        isPlaceholder: rpc.isPlaceholderData,
        previousOwnership:
          !owner && ownership.isFetching && !rpc.isError
            ? previousNameOwnership(record, previousOwners.get(label))
            : undefined,
        level: metadata[label]?.level || 0,
        memo: metadata[label]?.memo || "",
      };
    });
  }, [
    labels,
    records,
    rpc.isError,
    rpc.isPlaceholderData,
    history.data,
    currentOwners,
    previousOwners,
    ownership.isFetching,
    metadata,
  ]);

  const loadingLabels = useMemo(
    () =>
      new Set(
        data
          .filter((record) => record.dataSource === "local" && rpc.isFetching)
          .map((record) => record.label),
      ),
    [data, rpc.isFetching],
  );

  const ownerLoadingLabels = useMemo(
    () =>
      new Set(
        ownerRecords
          .filter(
            (record) =>
              ownership.isFetching && !currentOwners.has(record.label),
          )
          .map((record) => record.label),
      ),
    [ownerRecords, ownership.isFetching, currentOwners],
  );

  const nameStateFailed = rpc.isError || !!rpc.data?.some((r) => r.stale);
  return {
    ...rpc,
    data,
    loadingLabels,
    ownerLoadingLabels,
    historyUnavailable: history.isError,
    failedQueries: { nameState: nameStateFailed, ownership: ownership.isError },
    isError: nameStateFailed || ownership.isError,
    refetch: (options?: RefetchOptions) => {
      return rpc.refetch(options).then((result) => {
        if (!result.isError && SUBGRAPH_URL) {
          for (const batch of historyBatches) {
            void queryClient.invalidateQueries({
              queryKey: ["name-history", batch, "mainnet-v2-schema-3"],
              exact: true,
            });
          }
        }
        if (ownership.isError) void ownership.refetch(options);
        return result;
      });
    },
  };
}

export function useNameRecords(labels: string[]) {
  return useRecords(labels, ["name-records"]);
}

export function useCollectionRecords(collectionId: string) {
  const collection = ENS_COLLECTIONS[collectionId];
  return useRecords(collection?.labels || [], [
    "collection-records",
    collectionId,
  ]);
}
