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
import { lifecycle } from "../utils/lifecycle";
import {
  BATCH_CONFIG,
  ENS_RECORDS_QUERY_VERSION,
  GRACE_PERIOD_DURATION,
} from "../config/constants";
import { SUBGRAPH_URL } from "../config/env";
import {
  getFullUserData,
  subscribeUserData,
} from "../services/storage/userStore";
import {
  createNameRecord,
  retainFailedSnapshots,
  collectSnapshot,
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

function enrichHistory(record: NameRecord, indexed?: NameHistory): NameRecord {
  if (!indexed || record.dataSource === "local") return record;
  if (
    record.v2State === "absent" &&
    record.registrationEligibility === "eligible" &&
    record.status === "Available" &&
    indexed.v1 &&
    !indexed.v2 &&
    lifecycle(indexed.v1.expiryTime) === "Released"
  ) {
    return {
      ...record,
      protocol: "v1" as const,
      status: "Released" as const,
      ...indexed.v1,
      releaseTime: indexed.v1.expiryTime + GRACE_PERIOD_DURATION,
      owner: null,
    };
  }
  const sameVersion =
    record.protocol === "unknown" ? undefined : indexed[record.protocol];
  return sameVersion && sameVersion.expiryTime === record.expiryTime
    ? { ...record, registeredTime: sameVersion.registeredTime }
    : record;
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
        if (wanted.has(record.label)) collectSnapshot(records, record);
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
  const rpc = useQuery({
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
    placeholderData: (previousData) => {
      const matches = new Map(
        previousData?.map((record) => [record.label, record]),
      );
      cachedRecords.forEach((record) => collectSnapshot(matches, record));
      const records = labels.flatMap((label) => matches.get(label) || []);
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

  const ownerMap = useMemo(() => {
    const owners = new Map<string, NameOwnership>();
    const snapshots = new Set(
      [...cachedRecords.values(), ...(rpc.data || [])].map(
        (record) => `${record.label}:${record.blockNumber}`,
      ),
    );
    const addOwner = (entry: NameOwnership) => {
      const key = `${entry.label}:${entry.blockNumber}`;
      if (snapshots.has(key)) owners.set(key, entry);
    };
    const cached = queryClient.getQueriesData<NameOwnership[]>({
      queryKey: ["name-owners"],
    });
    for (const [, entries] of cached) {
      entries?.forEach(addOwner);
    }
    ownership.data?.forEach(addOwner);
    return owners;
  }, [queryClient, cachedRecords, rpc.data, ownership.data]);

  // History only enriches successful RPC facts. A slow or unavailable subgraph
  // must not delay current ownership, expiry, or registration eligibility.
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
      queryKey: ["name-history", batch, "mainnet-v2-schema-2"],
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
    const records = new Map(cachedRecords);
    rpc.data?.forEach((record) => records.set(record.label, record));
    return labels.map((label) => {
      const base = records.get(label) || createNameRecord(label);
      const owner =
        base.protocol === "v1"
          ? ownerMap.get(`${label}:${base.blockNumber}`)
          : undefined;
      const record = enrichHistory(
        owner ? { ...base, ...owner } : base,
        history.data.get(label),
      );
      // Edits made while a request is in flight remain authoritative locally.
      return {
        ...record,
        stale: record.stale || rpc.isError,
        level: metadata[label]?.level || 0,
        memo: metadata[label]?.memo || "",
      };
    });
  }, [
    labels,
    rpc.data,
    rpc.isError,
    history.data,
    cachedRecords,
    ownerMap,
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
              ownership.isFetching &&
              !ownerMap.has(`${record.label}:${record.blockNumber}`),
          )
          .map((record) => record.label),
      ),
    [ownerRecords, ownership.isFetching, ownerMap],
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
              queryKey: ["name-history", batch, "mainnet-v2-schema-2"],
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
