import { useClientContracts, useSupplierContracts } from "@ampm/api-client";
import type { ContractParty, WeddingContract, WeddingProjectStaffView } from "@ampm/core";

import { useContractPermissions } from "./use-contract-permissions";

/** One kind of a wedding's contracts, as a list asks for it. */
export interface PartyContracts {
  readonly items: readonly WeddingContract[];
  readonly isPending: boolean;
  readonly error: Error | null;
  readonly refetch: () => unknown;
}

/**
 * A wedding's contracts of each kind its reader may have. The client's come in one answer and the hotels' and
 * vendors' in another, each asked for only by someone who reads some of it.
 *
 *   const contractsWith = useWeddingContracts(wedding);
 *   contractsWith("hotel").items;
 */
export function useWeddingContracts(
  wedding: WeddingProjectStaffView,
): (party: ContractParty) => PartyContracts {
  const { reads } = useContractPermissions(wedding);
  const client = useClientContracts(wedding.id, { enabled: reads.includes("client") });
  const suppliers = useSupplierContracts(wedding.id, {
    enabled: reads.some((party) => party !== "client"),
  });
  return (party) => {
    const { data, error, refetch, isPending } = party === "client" ? client : suppliers;
    const all: readonly WeddingContract[] = data?.items ?? [];
    const items = all.filter((contract) => contract.party === party);
    return { items, isPending, error: data ? null : error, refetch };
  };
}

/**
 * One of a wedding's contracts by its id, looked for among those the reader may have; null while they load, or
 * where there is none.
 *
 *   const { contract, isPending, error } = useWeddingContract(wedding, contractId);
 */
export function useWeddingContract(wedding: WeddingProjectStaffView, contractId: string) {
  const { reads } = useContractPermissions(wedding);
  const contractsWith = useWeddingContracts(wedding);
  const lists = reads.map(contractsWith);
  const refetch = (): void => {
    for (const list of lists) void list.refetch();
  };
  return {
    contract: lists.flatMap(({ items }) => items).find(({ id }) => id === contractId) ?? null,
    isPending: lists.some(({ isPending }) => isPending),
    error: lists.find(({ error }) => error !== null)?.error ?? null,
    refetch,
  };
}
