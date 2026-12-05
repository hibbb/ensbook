// src/services/graph/fetchLabels.ts

import { lifecycle, timestamp, V2_GRACE } from "../../utils/lifecycle";
import { namehash, normalize } from "viem/ens";
import { queryData, type GraphQLQueryCode } from "./client";
import { ETH_PARENT_HASH, GRAPHQL_CONFIG } from "../../config/constants";
import type { ClassifiedInputs } from "../../utils/parseInputs";
import { MAINNET_CONTRACTS } from "../../config/contracts";

const NAME_WRAPPER_ADDRESS = MAINNET_CONTRACTS.ENS_NAME_WRAPPER.toLowerCase();
const V2_ETH_REGISTRY = MAINNET_CONTRACTS.ENS_V2_ETH_REGISTRY.toLowerCase();

interface DomainMetaResponse {
  domains: {
    id: string;
    registryToken?: { id: string } | null;
    wrappedOwner?: { id: string };
    registrant?: { id: string };
    registration?: { expiryDate: string };
  }[];
}

// 1. 更新接口定义：增加 registration 字段
interface OwnerDomainsResponse {
  ensv2NameSlots: {
    id: string;
    label: string | null;
    status: "AVAILABLE" | "RESERVED" | "REGISTERED";
    owner?: { id: string } | null;
    expiryDate?: string | null;
  }[];
  wrappedDomains: {
    id: string;
    labelName: string | null;
    expiryDate?: string | null;
    registrant?: { id: string };
    registryToken?: { id: string } | null;
  }[];
  legacyDomains: {
    id: string;
    labelName: string | null;
    expiryDate?: string | null;
    // 新增嵌套对象
    registration?: {
      expiryDate: string;
    } | null;
    registryToken?: { id: string } | null;
  }[];
}

export async function fetchLabels(
  classified: ClassifiedInputs,
  signal?: AbortSignal,
): Promise<string[]> {
  if (!classified) return [];

  const { sameOwners, pureLabels, ethAddresses } = classified;

  const [fetchedFromSame, fetchedFromAddr] = await Promise.all([
    fetchLabelsFromSameOwners(sameOwners, signal),
    fetchDomainsByAddresses(new Set(ethAddresses), signal),
  ]);

  const finalLabels = new Set([
    ...pureLabels,
    ...fetchedFromSame,
    ...fetchedFromAddr,
  ]);

  return Array.from(finalLabels);
}

/**
 * 核心复用逻辑
 */
async function fetchDomainsByAddresses(
  addresses: Set<string>,
  signal?: AbortSignal,
): Promise<string[]> {
  if (addresses.size === 0) return [];

  const lowerCaseOwners = Array.from(addresses).map((addr) =>
    addr.toLowerCase(),
  );

  // Domain.isMigrated marks migration from the old ENSv1 registry, not ENSv2.
  // A current registryToken identifies the ENSv2 compatibility projection;
  // enumerate those names from native slots instead of treating them as V1.
  const labelsQuery: GraphQLQueryCode = {
    str: `query getLabelsByOwners($owners: [String!]!, $ethParent: String!, $registry: Bytes!, $v2Cursor: Bytes!, $wrappedCursor: ID!, $legacyCursor: ID!) {
      ensv2NameSlots(
        first: ${GRAPHQL_CONFIG.FETCH_LIMIT},
        where: { registry: $registry, owner_in: $owners, status: REGISTERED, id_gt: $v2Cursor }, orderBy: id, orderDirection: asc
      ) {
        id
        label
        status
        owner { id }
        expiryDate
      }
      wrappedDomains: domains(
        first: ${GRAPHQL_CONFIG.FETCH_LIMIT},
        where: {
          id_gt: $wrappedCursor,
          wrappedOwner_in: $owners,
          parent: $ethParent,
          labelName_not: null,
          registryToken: null,
        }
        orderBy: id, orderDirection: asc
      ) {
        id
        labelName
        expiryDate
        registrant { id }
        registryToken { id }
      }

      legacyDomains: domains(
        first: ${GRAPHQL_CONFIG.FETCH_LIMIT},
        where: {
          id_gt: $legacyCursor,
          registrant_in: $owners,
          parent: $ethParent,
          labelName_not: null,
          registryToken: null
        }
        orderBy: id, orderDirection: asc
      ) {
        id
        labelName
        expiryDate
        registryToken { id }
        registration {
          expiryDate
        }
      }
    }`,
    vars: {
      owners: lowerCaseOwners,
      ethParent: ETH_PARENT_HASH,
      registry: V2_ETH_REGISTRY,
      v2Cursor: "0x",
      wrappedCursor: "",
      legacyCursor: "",
    },
  };

  const labelsData: OwnerDomainsResponse = {
    ensv2NameSlots: [],
    wrappedDomains: [],
    legacyDomains: [],
  };
  let hasMore = true;
  while (hasMore) {
    signal?.throwIfAborted();
    const page = (await queryData(labelsQuery, signal)) as OwnerDomainsResponse;
    labelsData.ensv2NameSlots.push(...page.ensv2NameSlots);
    labelsData.wrappedDomains.push(...page.wrappedDomains);
    labelsData.legacyDomains.push(...page.legacyDomains);
    hasMore = false;
    for (const [key, cursor] of [
      ["ensv2NameSlots", "v2Cursor"],
      ["wrappedDomains", "wrappedCursor"],
      ["legacyDomains", "legacyCursor"],
    ] as const) {
      const rows = page[key];
      if (rows.length === 0) continue;
      const last = rows[rows.length - 1].id;
      if (!last || last <= String(labelsQuery.vars[cursor]))
        throw new Error("ENS pagination did not advance");
      labelsQuery.vars[cursor] = last;
      // Each root has an independent cursor, including pages that finish early.
      if (rows.length === GRAPHQL_CONFIG.FETCH_LIMIT) hasMore = true;
    }
  }
  const now = Math.floor(Date.now() / 1000);

  // Wrapped 域名的判断逻辑保持不变 (NameWrapper 的 expiryDate 通常比较可靠)
  const isWrappedNotExpired = (expiryDate?: string | null) => {
    return timestamp(expiryDate) > now;
  };

  const validWrapped = labelsData.wrappedDomains
    .filter((d) => {
      if (typeof d.labelName !== "string") return false;
      if (d.registrant?.id.toLowerCase() !== NAME_WRAPPER_ADDRESS) {
        return false;
      }
      if (d.registryToken) return false;
      return isWrappedNotExpired(d.expiryDate);
    })
    .map((d) => d.labelName as string);

  // 3. 核心修复：Legacy 域名的过滤逻辑
  const v2Labels = labelsData.ensv2NameSlots
    .filter(
      (slot) =>
        slot.status === "REGISTERED" &&
        typeof slot.label === "string" &&
        isWithinV2RenewalWindow(slot.expiryDate),
    )
    .map((slot) => slot.label as string);

  const validLegacy = labelsData.legacyDomains
    .filter((d) => {
      if (typeof d.labelName !== "string") return false;
      if (d.registryToken) return false;

      if (d.registration)
        return ["Active", "Grace"].includes(
          lifecycle(timestamp(d.registration.expiryDate)),
        );
      return timestamp(d.expiryDate) > now;
    })
    .map((d) => d.labelName as string);

  return [...v2Labels, ...validWrapped, ...validLegacy];
}

async function fetchLabelsFromSameOwners(
  names: string[],
  signal?: AbortSignal,
): Promise<string[]> {
  if (names.length === 0) return [];
  const normalizedNames = names.flatMap((raw) => {
    try {
      const name = normalize(raw);
      return name.endsWith(".eth") && name.split(".").length === 2
        ? [name]
        : [];
    } catch {
      return [];
    }
  });
  const domainIDs = normalizedNames.map((name) => namehash(name));
  const labels = normalizedNames.map((name) => name.slice(0, -4));
  if (domainIDs.length === 0) return [];
  const metaQuery: GraphQLQueryCode = {
    str: `query getOwners($ids: [ID!]!, $labels: [String!]!, $registry: Bytes!) {
      domains(where: { id_in: $ids }) {
        registryToken { id }
        registration { expiryDate }
        wrappedOwner { id }
        registrant { id }
      }
      ensv2NameSlots(where: { registry: $registry, label_in: $labels, status: REGISTERED }) {
        label
        expiryDate
        owner { id }
      }
    }`,
    vars: { ids: domainIDs, labels, registry: V2_ETH_REGISTRY },
  };
  const metaData = (await queryData(
    metaQuery,
    signal,
  )) as DomainMetaResponse & {
    ensv2NameSlots: {
      label: string;
      owner?: { id: string } | null;
      expiryDate?: string | null;
    }[];
  };
  const ownerAddresses = new Set<string>();
  metaData.domains.forEach((d) => {
    if (
      d.registryToken ||
      !["Active", "Grace"].includes(
        lifecycle(timestamp(d.registration?.expiryDate)),
      )
    )
      return;
    const ownerId =
      d.registrant?.id.toLowerCase() === NAME_WRAPPER_ADDRESS
        ? d.wrappedOwner?.id
        : d.registrant?.id;
    if (ownerId) ownerAddresses.add(ownerId);
  });
  metaData.ensv2NameSlots.forEach((slot) => {
    if (slot.owner?.id && isWithinV2RenewalWindow(slot.expiryDate)) {
      ownerAddresses.add(slot.owner.id);
    }
  });
  return fetchDomainsByAddresses(ownerAddresses, signal);
}

function isWithinV2RenewalWindow(expiryDate?: string | null): boolean {
  return ["Active", "Grace"].includes(
    lifecycle(timestamp(expiryDate), V2_GRACE),
  );
}
