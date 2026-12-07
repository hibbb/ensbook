import { MAINNET_CONTRACTS } from "../../config/contracts";
import { BATCH_CONFIG } from "../../config/constants";
import { timestamp } from "../../utils/lifecycle";
import { queryData } from "./client";

type History = { registeredTime: number; expiryTime: number };
export type NameHistory = {
  v1?: History & {
    registrant?: string;
    indexedBlock?: number;
    indexedTimestamp?: number;
  };
  v2?: History;
};

interface HistoryResponse {
  registrations: {
    labelName: string;
    expiryDate: string;
    registrationDate: string;
    registrant?: { id: string };
  }[];
  _meta?: {
    block: { number: number; timestamp?: number | null };
    hasIndexingErrors: boolean;
  };
  ensv2NameSlots: {
    label: string;
    migratedFromV1: boolean;
    currentResource?: { createdAt: string };
    expiryDate: string;
  }[];
}

export async function fetchNameHistory(labels: string[], signal: AbortSignal) {
  const history = new Map<string, NameHistory>();
  const result = await queryData(
    {
      str: `query NameHistory($labels: [String!]!, $registry: Bytes!) {
        _meta { block { number timestamp } hasIndexingErrors }
        registrations(first: ${BATCH_CONFIG.GRAPH_CHUNK_SIZE}, where: {labelName_in: $labels}) {
          labelName expiryDate registrationDate registrant { id }
        }
        ensv2NameSlots(first: ${BATCH_CONFIG.GRAPH_CHUNK_SIZE}, where: {registry: $registry, label_in: $labels}) {
          label migratedFromV1 currentResource { createdAt } expiryDate
        }
      }`,
      vars: {
        labels,
        registry: MAINNET_CONTRACTS.ENS_V2_ETH_REGISTRY,
      },
    },
    signal,
  );
  const data = result as HistoryResponse;
  for (const r of data.registrations) {
    history.set(r.labelName, {
      v1: {
        registeredTime: timestamp(r.registrationDate),
        expiryTime: timestamp(r.expiryDate),
        registrant:
          data._meta?.hasIndexingErrors === false
            ? r.registrant?.id
            : undefined,
        indexedBlock: data._meta?.block.number,
        indexedTimestamp: timestamp(data._meta?.block.timestamp),
      },
    });
  }
  for (const r of data.ensv2NameSlots) {
    history.set(r.label, {
      ...history.get(r.label),
      v2: {
        registeredTime: r.migratedFromV1
          ? history.get(r.label)?.v1?.registeredTime || 0
          : timestamp(r.currentResource?.createdAt),
        expiryTime: timestamp(r.expiryDate),
      },
    });
  }
  return history;
}
