import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  vendorCounts,
  vendorPage,
  vendorProfile,
  vendorRemovedResponse,
  vendorStatusChangeResponse,
  type VendorCounts,
  type VendorCountsQuery,
  type VendorCreateInput,
  type VendorListItem,
  type VendorListQuery,
  type VendorProfile,
  type VendorRemovedResponse,
  type VendorStatusChangeRequest,
  type VendorStatusChangeResponse,
  type VendorUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";
import { useReadVendorsAgain, VENDORS_PATH, VENDORS_QUERY_KEY } from "./vendor-keys";

/*
 * AMPM's vendors as the team keeps them (TW-60, TW-61, D-328). What few people read of one, and when it is free,
 * have hooks of their own (`use-vendor-private`, `use-vendor-availability`). The routes answer 404 while weddings
 * are off.
 */

export { VENDORS_PATH, VENDORS_QUERY_KEY };

/** The list's filters; the cursor is the hook's own. */
export type VendorsQuery = Partial<Omit<VendorListQuery, "cursor">>;

function addressOf(path: string, given: Record<string, string | undefined>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(given)) {
    if (value) params.set(key, value);
  }
  const words = params.toString();
  return words ? `${path}?${words}` : path;
}

/**
 * The list's address for its filters, only those given, in a fixed order.
 *
 * @example
 * vendorsPath({ status: "preferred" }); // "/vendors-admin/vendors?status=preferred&limit=50"
 */
export function vendorsPath(query: VendorsQuery & { readonly cursor?: string | undefined }) {
  const { search, status, categoryId, from, to, leaveOut, cursor, limit = 50 } = query;
  const given = { search, status, categoryId, from, to, leaveOut, cursor, limit: String(limit) };
  return addressOf(VENDORS_PATH, given);
}

/**
 * The vendors, by name. Asked about some days (`from`, `to`), each says what it said of them; only a reader of
 * availability may ask.
 *
 *   const vendors = useVendors({ categoryId, from: "2027-04-22", to: "2027-04-24", leaveOut: "taken" });
 */
export function useVendors(query: VendorsQuery = {}, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<VendorListItem>(
    [...VENDORS_QUERY_KEY, "list", query],
    (cursor, signal) => api.get(vendorsPath({ ...query, cursor }), vendorPage, signal),
    options,
  );
}

/** How many vendors the same filters leave, in all and in each category. */
export function useVendorCounts(
  query: VendorCountsQuery = {},
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  const { search, status, from, to, leaveOut } = query;
  const path = addressOf(`${VENDORS_PATH}/counts`, { search, status, from, to, leaveOut });
  return useQuery<VendorCounts>({
    queryKey: [...VENDORS_QUERY_KEY, "counts", query],
    queryFn: ({ signal }) => api.get(path, vendorCounts, signal),
    enabled,
  });
}

/** One vendor's profile, without the parts few people read. */
export function useVendor(vendorId: string) {
  const api = useApiClient();
  return useQuery<VendorProfile>({
    queryKey: [...VENDORS_QUERY_KEY, vendorId],
    queryFn: ({ signal }) => api.get(`${VENDORS_PATH}/${vendorId}`, vendorProfile, signal),
  });
}

/** Add a vendor. Its name must be the only one in its city. */
export function useCreateVendor() {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<VendorProfile, Error, VendorCreateInput>({
    mutationFn: (body) =>
      api.request(VENDORS_PATH, { method: "POST", body, schema: vendorProfile }),
    onSettled: readAgain,
  });
}

/** Change a vendor's profile, or where AMPM stands with it. */
export function useUpdateVendor(vendorId: string) {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<VendorProfile, Error, VendorUpdateRequest>({
    mutationFn: (body) =>
      api.request(`${VENDORS_PATH}/${vendorId}`, { method: "PATCH", body, schema: vendorProfile }),
    onSettled: readAgain,
  });
}

/** Take a vendor off the list. What was kept of it is forgotten here first, since it answers 404 from now on. */
export function useRemoveVendor() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<VendorRemovedResponse, Error, string>({
    mutationFn: (vendorId) =>
      api.request(`${VENDORS_PATH}/${vendorId}`, {
        method: "DELETE",
        schema: vendorRemovedResponse,
      }),
    onSuccess: (_, vendorId) => {
      queryClient.removeQueries({ queryKey: [...VENDORS_QUERY_KEY, vendorId] });
      readAgain();
    },
  });
}

/** Say of up to 200 vendors at once where AMPM stands with them. All of them change, or none does. */
export function useChangeVendorStatuses() {
  const api = useApiClient();
  const readAgain = useReadVendorsAgain();
  return useMutation<VendorStatusChangeResponse, Error, VendorStatusChangeRequest>({
    mutationFn: (body) =>
      api.request(`${VENDORS_PATH}/status`, {
        method: "POST",
        body,
        schema: vendorStatusChangeResponse,
      }),
    onSettled: readAgain,
  });
}
