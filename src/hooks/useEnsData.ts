import { normalize } from "viem/ens";
// src/hooks/useEnsData.ts

import { useQuery } from "@tanstack/react-query";
import { fetchNameHistory } from "../services/graph/fetchNameRecords";
import { fetchNameRecordsRPC } from "../services/rpc/fetchNameRecords";
import { fetchLabels } from "../services/graph/fetchLabels";
import type { ClassifiedInputs } from "../utils/parseInputs";
import { ENS_COLLECTIONS } from "../config/collections";
import { lifecycle } from "../utils/lifecycle";
import { GRACE_PERIOD_DURATION } from "../config/constants";

function normalizeLabels(labels: string[]) {
  return Array.from(
    new Set(
      labels.flatMap((raw) => {
        try {
          const label = normalize(raw.trim()).replace(/\.eth$/, "");
          return label && !label.includes(".") ? [label] : [];
        } catch {
          return [];
        }
      }),
    ),
  );
}

async function loadRecords(input: string[], signal: AbortSignal) {
  const labels = normalizeLabels(input);
  const [records, history] = await Promise.all([
    fetchNameRecordsRPC(labels),
    fetchNameHistory(
      labels,
      AbortSignal.any([signal, AbortSignal.timeout(5000)]),
    ),
  ]);
  signal.throwIfAborted();
  return records.map((record) => {
    const indexed = history.get(record.label);
    if (!indexed) return record;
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
  });
}

export function useNameRecords(labels: string[]) {
  return useQuery({
    queryKey: ["name-records", labels, "mainnet-v2-schema-2"],
    queryFn: ({ signal }) => loadRecords(labels, signal),
    retry: 1,
    enabled: labels.length > 0,
    staleTime: 1000 * 30,
    refetchInterval: 1000 * 30,
    placeholderData: (previousData, previousQuery) => {
      if (!previousData) return undefined;
      const previousLabels = previousQuery?.queryKey[1] as string[] | undefined;
      if (!previousLabels || !Array.isArray(previousLabels)) return undefined;

      const newLabelSet = new Set(labels);
      const prevLabelSet = new Set(previousLabels);

      const isAppending = previousLabels.every((label) =>
        newLabelSet.has(label),
      );
      const isDeleting = labels.every((label) => prevLabelSet.has(label));

      return isAppending || isDeleting ? previousData : undefined;
    },
  });
}

export function useCollectionRecords(collectionId: string) {
  const collection = ENS_COLLECTIONS[collectionId];
  const labels = collection?.labels || [];

  return useQuery({
    queryKey: [
      "collection-records",
      collectionId,
      labels,
      "mainnet-v2-schema-2",
    ],
    queryFn: ({ signal }) => loadRecords(labels, signal),
    enabled: !!collection && labels.length > 0,
    staleTime: 1000 * 30,
    refetchInterval: 1000 * 30,
  });
}

// ... (useEnsLabels 保持不变，因为反查必须依赖 Graph)
export function useEnsLabels(classifiedInputs: ClassifiedInputs) {
  const hasInputs =
    classifiedInputs.sameOwners.length > 0 ||
    classifiedInputs.pureLabels.length > 0 ||
    classifiedInputs.ethAddresses.length > 0;

  return useQuery({
    queryKey: ["ens-labels", classifiedInputs, "mainnet-v2-schema-2"],
    queryFn: ({ signal }) => fetchLabels(classifiedInputs, signal),
    enabled: hasInputs,
    staleTime: 1000 * 30,
    refetchInterval: 1000 * 30,
  });
}
