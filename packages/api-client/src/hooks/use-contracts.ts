import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  clientContract,
  clientContractList,
  supplierContract,
  supplierContractList,
  type ClientContract,
  type ClientContractCreateInput,
  type ClientContractList,
  type ClientContractUpdateInput,
  type SupplierContract,
  type SupplierContractCreateInput,
  type SupplierContractList,
  type SupplierContractUpdateInput,
  type WeddingContract,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { budgetKey } from "./use-budget";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./use-weddings";
import { useReadWeddingVendorsAgain } from "./vendor-keys";

/*
 * A wedding's contracts (D-324), read as two lists: AMPM's with the client, and those with the hotels and
 * vendors it buys from, which fewer people may read. A screen asks for the ones its reader may have.
 */

/** Everything read about one wedding's contracts hangs under this. */
export const contractsKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "contracts"] as const;

/** Where the contracts of a kind live: "client", or "suppliers" for the hotels' and vendors'. */
export const contractsPath = (projectId: string, party: WeddingContract["party"]) =>
  `${WEDDINGS_PATH}/${projectId}/contracts/${party === "client" ? "client" : "suppliers"}`;

/**
 * After any write, a refused one too: the contracts; the budget, whose lines say which contract they are on and
 * whether that has bound them; and the vendors, whose signed contract moves them on (D-335).
 */
export function useReadContractsAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  const readVendorsAgain = useReadWeddingVendorsAgain(projectId);
  return () => {
    readVendorsAgain();
    for (const queryKey of [contractsKey(projectId), budgetKey(projectId)]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

interface ReadOptions {
  readonly enabled?: boolean;
}

/** AMPM's contracts with the wedding's own client, the newest first. */
export function useClientContracts(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<ClientContractList>({
    queryKey: [...contractsKey(projectId), "client"],
    queryFn: ({ signal }) =>
      api.get(contractsPath(projectId, "client"), clientContractList, signal),
    enabled,
  });
}

/**
 * The contracts with the wedding's hotels and vendors that the reader may see: the hotel team has the
 * hotels', and the vendor team the vendors'.
 *
 *   const contracts = useSupplierContracts(wedding.id, { enabled: canRead });
 */
export function useSupplierContracts(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<SupplierContractList>({
    queryKey: [...contractsKey(projectId), "suppliers"],
    queryFn: ({ signal }) =>
      api.get(contractsPath(projectId, "hotel"), supplierContractList, signal),
    enabled,
  });
}

/** Write a contract with the client: a draft, until it is sent or signed. */
export function useCreateClientContract(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadContractsAgain(projectId);
  return useMutation<ClientContract, Error, ClientContractCreateInput>({
    mutationFn: (body) =>
      api.request(contractsPath(projectId, "client"), {
        method: "POST",
        body,
        schema: clientContract,
      }),
    onSettled: readAgain,
  });
}

/** Change it: only the fields sent. The terms of a signed one are settled. */
export function useUpdateClientContract(projectId: string, contractId: string) {
  const api = useApiClient();
  const readAgain = useReadContractsAgain(projectId);
  return useMutation<ClientContract, Error, ClientContractUpdateInput>({
    mutationFn: (body) =>
      api.request(`${contractsPath(projectId, "client")}/${contractId}`, {
        method: "PATCH",
        body,
        schema: clientContract,
      }),
    onSettled: readAgain,
  });
}

/**
 * Write a contract with one of the wedding's hotels, one of the vendors its family chose, or somebody by name.
 *
 *   const create = useCreateSupplierContract(wedding.id);
 *   create.mutate({ title: "Rooms", supplier: { party: "hotel", hotelId }, cost, lineIds });
 */
export function useCreateSupplierContract(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadContractsAgain(projectId);
  return useMutation<SupplierContract, Error, SupplierContractCreateInput>({
    mutationFn: (body) =>
      api.request(contractsPath(projectId, "hotel"), {
        method: "POST",
        body,
        schema: supplierContract,
      }),
    onSettled: readAgain,
  });
}

/** Change it: only the fields sent. `lineIds` is every line it pays for, so one left out comes off it. */
export function useUpdateSupplierContract(projectId: string, contractId: string) {
  const api = useApiClient();
  const readAgain = useReadContractsAgain(projectId);
  return useMutation<SupplierContract, Error, SupplierContractUpdateInput>({
    mutationFn: (body) =>
      api.request(`${contractsPath(projectId, "hotel")}/${contractId}`, {
        method: "PATCH",
        body,
        schema: supplierContract,
      }),
    onSettled: readAgain,
  });
}
