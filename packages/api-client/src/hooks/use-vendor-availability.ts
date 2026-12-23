import { useMutation, useQuery } from "@tanstack/react-query";
import {
  vendorAvailabilityList,
  vendorAvailabilityWindow,
  type VendorAvailabilityCreateInput,
  type VendorAvailabilityList,
  type VendorAvailabilityUpdateRequest,
  type VendorAvailabilityWindow,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useReadVendorsAgain, VENDORS_PATH, VENDORS_QUERY_KEY } from "./vendor-keys";

/* When a vendor said it is free (GP-21, D-328), for the few roles that read it: ask only once `enabled`. */

const pathTo = (vendorId: string): string => `${VENDORS_PATH}/${vendorId}/availability`;

/** What a vendor said of the days still to come, the soonest first, each with who heard it and when. */
export function useVendorAvailability(
  vendorId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<VendorAvailabilityList>({
    queryKey: [...VENDORS_QUERY_KEY, vendorId, "availability"],
    queryFn: ({ signal }) => api.get(pathTo(vendorId), vendorAvailabilityList, signal),
    enabled,
  });
}

/** Write down what a vendor said of some days: it counts as heard now, from whoever writes it. */
export function useAddVendorDays(vendorId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<VendorAvailabilityWindow, Error, VendorAvailabilityCreateInput>({
    mutationFn: (body) =>
      api.request(pathTo(vendorId), { method: "POST", body, schema: vendorAvailabilityWindow }),
    onSettled: readAgain,
  });
}

/** Change what was written down. New days or a new answer count as heard now; a note does not. */
export function useUpdateVendorDays(vendorId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<
    VendorAvailabilityWindow,
    Error,
    { readonly windowId: string; readonly body: VendorAvailabilityUpdateRequest }
  >({
    mutationFn: ({ windowId, body }) =>
      api.request(`${pathTo(vendorId)}/${windowId}`, {
        method: "PATCH",
        body,
        schema: vendorAvailabilityWindow,
      }),
    onSettled: readAgain,
  });
}

/**
 * Say the vendor was asked again and it is still so.
 *
 *   confirm.mutate(window.id); // no longer stale, and heard by whoever pressed it
 */
export function useConfirmVendorDays(vendorId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<VendorAvailabilityWindow, Error, string>({
    mutationFn: (windowId) =>
      api.request(`${pathTo(vendorId)}/${windowId}/confirm`, {
        method: "POST",
        schema: vendorAvailabilityWindow,
      }),
    onSettled: readAgain,
  });
}
