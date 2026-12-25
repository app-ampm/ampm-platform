import { useMutation, useQueries, useQuery } from "@tanstack/react-query";
import {
  vendorDelivery,
  vendorOptionItem,
  vendorWorkList,
  type VendorContactSharingRequest,
  type VendorDeliverableCreateInput,
  type VendorDeliverableMoveRequest,
  type VendorDeliverableUpdateRequest,
  type VendorDelivery,
  type VendorOptionItem,
  type VendorWorkSummary,
} from "@ampm/core";

import { useApiClient } from "../provider";
import {
  useReadWeddingVendorsAgain,
  VENDORS_QUERY_KEY,
  weddingVendorsKey,
  weddingVendorsPath,
} from "./vendor-keys";

/*
 * What a vendor brings to a wedding once its family chose it (TW-63, D-335), whether that family sees whom to ring
 * there, and what each vendor does for AMPM. The first write under way can move the vendor on, so every write reads
 * the wedding's vendors again.
 */

interface ReadOptions {
  readonly enabled?: boolean;
}

const optionPath = (projectId: string, optionId: string): string =>
  `${weddingVendorsPath(projectId)}/${optionId}`;

/**
 * Everything one vendor brings, the soonest due first. Ask only for who has a part in it: anyone else is refused.
 *
 *   const delivery = useVendorDelivery(wedding.id, option.id, { enabled: canRead });
 */
export function useVendorDelivery(
  projectId: string,
  optionId: string,
  { enabled = true }: ReadOptions = {},
) {
  const api = useApiClient();
  return useQuery<VendorDelivery>({
    queryKey: [...weddingVendorsKey(projectId), optionId, "deliverables"],
    queryFn: ({ signal }) =>
      api.get(`${optionPath(projectId, optionId)}/deliverables`, vendorDelivery, signal),
    enabled,
  });
}

interface DeliveryWrite {
  readonly method: "POST" | "PATCH" | "DELETE";
  /** What follows the vendor in the address. */
  readonly path: string;
  readonly body?: object;
}

/** One change of what a vendor brings: it answers with the whole list. */
function useDeliveryWrite<T>(
  projectId: string,
  optionId: string,
  write: (given: T) => DeliveryWrite,
) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorDelivery, Error, T>({
    mutationFn: (given) => {
      const { path, ...rest } = write(given);
      return api.request(`${optionPath(projectId, optionId)}${path}`, {
        ...rest,
        schema: vendorDelivery,
      });
    },
    onSettled: readAgain,
  });
}

/** Write down something the vendor brings. */
export const useAddVendorDeliverable = (projectId: string, optionId: string) =>
  useDeliveryWrite<VendorDeliverableCreateInput>(projectId, optionId, (body) => ({
    method: "POST",
    path: "/deliverables",
    body,
  }));

/** Change it: only the fields sent. */
export const useUpdateVendorDeliverable = (
  projectId: string,
  optionId: string,
  deliverableId: string,
) =>
  useDeliveryWrite<VendorDeliverableUpdateRequest>(projectId, optionId, (body) => ({
    method: "PATCH",
    path: `/deliverables/${deliverableId}`,
    body,
  }));

/**
 * Move it on, or send it back with what to put right.
 *
 *   move.mutate({ to: "delivered" });
 */
export const useMoveVendorDeliverable = (
  projectId: string,
  optionId: string,
  deliverableId: string,
) =>
  useDeliveryWrite<VendorDeliverableMoveRequest>(projectId, optionId, (body) => ({
    method: "POST",
    path: `/deliverables/${deliverableId}/moves`,
    body,
  }));

/** Take off something that was never to come. */
export const useRemoveVendorDeliverable = (
  projectId: string,
  optionId: string,
  deliverableId: string,
) =>
  useDeliveryWrite<void>(projectId, optionId, () => ({
    method: "DELETE",
    path: `/deliverables/${deliverableId}`,
  }));

/** Say that the vendor is finished, once everything it brings is accepted. There is no way back. */
export const useFinishVendor = (projectId: string, optionId: string) =>
  useDeliveryWrite<void>(projectId, optionId, () => ({ method: "POST", path: "/finish" }));

/** Let the wedding's family see whom to ring at this vendor, or stop it. */
export function useShareVendorContact(projectId: string, optionId: string) {
  const api = useApiClient();
  const readAgain = useReadWeddingVendorsAgain(projectId);
  return useMutation<VendorOptionItem, Error, VendorContactSharingRequest>({
    mutationFn: (body) =>
      api.request(`${optionPath(projectId, optionId)}/contact-sharing`, {
        method: "PUT",
        body,
        schema: vendorOptionItem,
      }),
    onSettled: readAgain,
  });
}

/** As many as a page of the list has, so another page is one more read and never the first ones again. */
const ASKED_AT_ONCE = 50;

export interface VendorWorkRead {
  readonly work: ReadonlyMap<string, VendorWorkSummary>;
  /** Whether some of it is still on its way. */
  readonly isPending: boolean;
}

/**
 * What each of these vendors does for AMPM, by the vendor's id: how many weddings, and which comes next. Only for who
 * reads every wedding's vendors and AMPM's contracts with them; one that is not here yet, or could not be read, is
 * not in the answer.
 *
 *   const { work } = useVendorWork(vendors.map(({ id }) => id), { enabled: canReadWork });
 *   work.get(vendor.id)?.weddings;
 */
export function useVendorWork(
  vendorIds: readonly string[],
  { enabled = true }: ReadOptions = {},
): VendorWorkRead {
  const api = useApiClient();
  const pages = Array.from({ length: Math.ceil(vendorIds.length / ASKED_AT_ONCE) }, (_, at) =>
    vendorIds.slice(at * ASKED_AT_ONCE, (at + 1) * ASKED_AT_ONCE),
  );
  return useQueries({
    queries: pages.map((ids) => ({
      queryKey: [...VENDORS_QUERY_KEY, "work", ids],
      queryFn: ({ signal }: { readonly signal: AbortSignal }) =>
        api.get(`/vendors-admin/work?ids=${ids.join(",")}`, vendorWorkList, signal),
      enabled,
    })),
    combine: (results) => ({
      work: new Map(
        results.flatMap(({ data }) => data?.items ?? []).map((work) => [work.vendorId, work]),
      ),
      isPending: results.some(({ isLoading }) => isLoading),
    }),
  });
}
