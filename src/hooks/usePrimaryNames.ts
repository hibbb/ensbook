import { useMemo } from "react";
import { useQueries } from "@tanstack/react-query";
import { isAddress, zeroAddress, type Address } from "viem";
import { fetchPrimaryName } from "../utils/fetchPrimaryName";
import type { NameRecord } from "../types/ensNames";

/** Share address-based results between table rows, filters, and pages. */
export function useOwnerPrimaryNames(addresses: string[], enabled = true) {
  const owners = useMemo(
    () =>
      Array.from(
        new Set(
          addresses
            .filter((address) => isAddress(address, { strict: false }))
            .map((address) => address.toLowerCase() as Address)
            .filter((address) => address !== zeroAddress),
        ),
      ).sort(),
    [addresses],
  );

  const queries = useQueries({
    queries: owners.map((address) => ({
      queryKey: ["owner-primary-name", 1, address],
      queryFn: () => fetchPrimaryName(address),
      enabled,
      staleTime: 1000 * 60 * 5,
      retry: 1,
    })),
    subscribed: enabled,
  });

  return useMemo(() => {
    const names = new Map<string, string | null>();
    owners.forEach((address, index) => {
      const name = queries[index].data;
      if (name !== undefined) names.set(address, name);
    });
    return names;
  }, [owners, queries]);
}

export function usePrimaryNames(records: NameRecord[] | undefined) {
  const addresses = useMemo(
    () =>
      records?.flatMap((record) => {
        const owner = record.owner ?? record.previousOwnership?.owner;
        return owner ? [owner] : [];
      }) || [],
    [records],
  );
  const primaryNames = useOwnerPrimaryNames(addresses);

  return useMemo(
    () =>
      records?.map((record) => ({
        ...record,
        ownerPrimaryName: record.owner
          ? primaryNames.get(record.owner.toLowerCase()) || undefined
          : undefined,
        previousOwnership: record.previousOwnership && {
          ...record.previousOwnership,
          primaryName:
            primaryNames.get(record.previousOwnership.owner.toLowerCase()) ||
            undefined,
        },
      })),
    [records, primaryNames],
  );
}
