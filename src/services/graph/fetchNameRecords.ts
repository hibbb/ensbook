import { MAINNET_CONTRACTS } from "../../config/contracts";
import { BATCH_CONFIG } from "../../config/constants";
import { timestamp } from "../../utils/lifecycle";
import { queryData } from "./client";

type History = { registeredTime: number; expiryTime: number };
export type NameHistory = { v1?: History; v2?: History };

interface HistoryResponse {
  registrations: {
    labelName: string;
    expiryDate: string;
    registrationDate: string;
  }[];
  ensv2NameSlots: {
    label: string;
    migratedFromV1: boolean;
    currentResource?: { createdAt: string };
    expiryDate: string;
  }[];
}

export async function fetchNameHistory(labels: string[], signal: AbortSignal) {
  const history = new Map<string, NameHistory>();
  const tasks: Promise<void>[] = [];
  for (let i = 0; i < labels.length; i += BATCH_CONFIG.GRAPH_CHUNK_SIZE) {
    const batch = labels.slice(i, i + BATCH_CONFIG.GRAPH_CHUNK_SIZE);
    tasks.push(
      queryData(
        {
          str: `query NameHistory($labels: [String!]!, $registry: Bytes!) {
        registrations(first: ${BATCH_CONFIG.GRAPH_CHUNK_SIZE}, where: {labelName_in: $labels}) {
          labelName expiryDate registrationDate
        }
        ensv2NameSlots(first: ${BATCH_CONFIG.GRAPH_CHUNK_SIZE}, where: {registry: $registry, label_in: $labels}) {
          label migratedFromV1 currentResource { createdAt } expiryDate
        }
      }`,
          vars: {
            labels: batch,
            registry: MAINNET_CONTRACTS.ENS_V2_ETH_REGISTRY,
          },
        },
        signal,
      ).then((result) => {
        const data = result as HistoryResponse;
        for (const r of data.registrations) {
          history.set(r.labelName, {
            v1: {
              registeredTime: timestamp(r.registrationDate),
              expiryTime: timestamp(r.expiryDate),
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
      }),
    );
  }
  await Promise.allSettled(tasks);
  return history;
}
