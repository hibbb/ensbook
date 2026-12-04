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
    isMigrated?: boolean;
    wrappedOwner?: { id: string };
    registrant?: { id: string };
    registration?: { expiryDate: string };
  }[];
}

// 1. 更新接口定义：增加 registration 字段
interface OwnerDomainsResponse {
  ensv2NameSlots: {
    label: string | null;
    status: "AVAILABLE" | "RESERVED" | "REGISTERED";
    owner?: { id: string } | null;
    expiryDate?: string | null;
  }[];
  wrappedDomains: {
    labelName: string | null;
    expiryDate?: string | null;
    registrant?: { id: string };
    isMigrated: boolean;
  }[];
  legacyDomains: {
    labelName: string | null;
    expiryDate?: string | null;
    // 新增嵌套对象
    registration?: {
      expiryDate: string;
    } | null;
    isMigrated?: boolean;
  }[];
}

export async function fetchLabels(
  classified: ClassifiedInputs,
): Promise<string[]> {
  if (!classified) return [];

  const { sameOwners, pureLabels, ethAddresses } = classified;

  const [fetchedFromSame, fetchedFromAddr] = await Promise.all([
    fetchLabelsFromSameOwners(sameOwners),
    fetchDomainsByAddresses(new Set(ethAddresses)),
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
): Promise<string[]> {
  if (addresses.size === 0) return [];

  const lowerCaseOwners = Array.from(addresses).map((addr) =>
    addr.toLowerCase(),
  );

  // 2. 更新 GraphQL 查询：请求 registration.expiryDate
  const labelsQuery: GraphQLQueryCode = {
    str: `query getLabelsByOwners($owners: [String!]!, $ethParent: String!, $registry: Bytes!) {
      ensv2NameSlots(
        first: ${GRAPHQL_CONFIG.FETCH_LIMIT},
        where: { registry: $registry, owner_in: $owners, status: REGISTERED }
      ) {
        label
        status
        owner { id }
        expiryDate
      }
      wrappedDomains: domains(
        first: ${GRAPHQL_CONFIG.FETCH_LIMIT},
        where: {
          wrappedOwner_in: $owners,
          parent: $ethParent,
          labelName_not: null,
        }
      ) {
        labelName
        expiryDate
        registrant { id }
        isMigrated
      }

      legacyDomains: domains(
        first: ${GRAPHQL_CONFIG.FETCH_LIMIT},
        where: {
          registrant_in: $owners,
          parent: $ethParent,
          labelName_not: null,
          isMigrated: false
        }
      ) {
        labelName
        expiryDate
        registration {
          expiryDate
        }
      }
    }`,
    vars: {
      owners: lowerCaseOwners,
      ethParent: ETH_PARENT_HASH,
      registry: V2_ETH_REGISTRY,
    },
  };

  const labelsData = (await queryData(labelsQuery)) as OwnerDomainsResponse;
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
      if (d.isMigrated) return false;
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

      if (d.registration)
        return ["Active", "Grace"].includes(
          lifecycle(timestamp(d.registration.expiryDate)),
        );
      return timestamp(d.expiryDate) > now;
    })
    .map((d) => d.labelName as string);

  return [...v2Labels, ...validWrapped, ...validLegacy];
}

async function fetchLabelsFromSameOwners(names: string[]): Promise<string[]> {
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
        isMigrated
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
  const metaData = (await queryData(metaQuery)) as DomainMetaResponse & {
    ensv2NameSlots: {
      label: string;
      owner?: { id: string } | null;
      expiryDate?: string | null;
    }[];
  };
  const ownerAddresses = new Set<string>();
  metaData.domains.forEach((d) => {
    if (
      d.isMigrated ||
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
  return fetchDomainsByAddresses(ownerAddresses);
}

function isWithinV2RenewalWindow(expiryDate?: string | null): boolean {
  return ["Active", "Grace"].includes(
    lifecycle(timestamp(expiryDate), V2_GRACE),
  );
}
