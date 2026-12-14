import { queryOptions, useQueries } from "@tanstack/react-query";
import { isAddress, isHex, zeroAddress } from "viem";
import { mainnet } from "viem/chains";
import type { NameRecord } from "../types/ensNames";
import { currentAsset } from "../utils/ens";
import { timestamp } from "../utils/lifecycle";
import {
  fetchDashboardAddress,
  type DashboardField,
  type DashboardTarget,
} from "../services/rpc/fetchDashboardAddress";
import { fetchDashboardContract } from "../services/rpc/fetchDashboardContract";

const ADDRESS_CACHE_MS = 120_000;

export function dashboardTarget(
  record: NameRecord,
  now: number,
): DashboardTarget | null {
  const asset = currentAsset(record);
  const { namehash, owner, expiryTime, blockNumber } = record;
  if (
    !asset ||
    record.status !== "Active" ||
    record.dataSource !== "rpc" ||
    !blockNumber ||
    !/^[1-9]\d*$/.test(blockNumber) ||
    !isHex(namehash) ||
    namehash.length !== 66 ||
    !owner ||
    !isAddress(owner) ||
    owner === zeroAddress ||
    timestamp(expiryTime) <= now
  )
    return null;

  const fields: DashboardField[] = [];
  if (record.protocol === "v1") {
    if (record.v1WrapperState === "unwrapped") fields.push("manager");
    fields.push("resolver");
  } else {
    fields.push("v2Resolver", "subregistry");
  }
  fields.push("ethAddress");
  return {
    ...asset,
    name: `${record.label}.eth`,
    namehash,
    owner,
    expiryTime,
    blockNumber,
    fields,
  };
}

export function dashboardAddressOptions(
  target: DashboardTarget,
  field: DashboardField,
) {
  return queryOptions({
    // Pin each read to the table snapshot, but don't miss the cache on every new block.
    queryKey: [
      "dashboard-address",
      mainnet.id,
      target.namehash,
      target.contract,
      target.tokenId,
      target.owner.toLowerCase(),
      target.expiryTime,
      field,
    ],
    queryFn: async ({ signal }) => {
      const result =
        field === "v2Resolver" || field === "subregistry"
          ? await fetchDashboardContract(target, field, signal)
          : {
              address: await fetchDashboardAddress(target, field, signal),
              classification: undefined,
            };
      return { ...result, blockNumber: target.blockNumber };
    },
    staleTime: (query) =>
      query.state.status === "error" ||
      query.state.data?.classification === "unverified"
        ? 0
        : ADDRESS_CACHE_MS,
    refetchInterval: ({ state }) => {
      if (state.fetchStatus !== "idle") return false;
      if (
        state.status === "error" ||
        state.data?.classification === "unverified"
      )
        return ADDRESS_CACHE_MS;
      if (!state.data || state.data.blockNumber === target.blockNumber)
        return false;
      // Changing blocks must not restart the two-minute cache window.
      return Math.max(
        1000,
        state.dataUpdatedAt + ADDRESS_CACHE_MS - Date.now(),
      );
    },
    gcTime: 900_000,
    retry: false,
  });
}

export function useDashboardAddresses(target: DashboardTarget, enabled = true) {
  return useQueries({
    queries: target.fields.map((field) => ({
      ...dashboardAddressOptions(target, field),
      enabled,
    })),
    subscribed: enabled,
  });
}
