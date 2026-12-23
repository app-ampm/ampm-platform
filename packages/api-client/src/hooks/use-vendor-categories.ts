import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  vendorCategoryList,
  vendorCategoryView,
  type VendorCategoryCreateRequest,
  type VendorCategoryList,
  type VendorCategoryUpdateRequest,
  type VendorCategoryView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import type { ReferenceChange } from "./use-reference-data";
import { useReadVendorsAgain } from "./vendor-keys";

/*
 * What vendors do for a wedding (D-328), the Vendor Coordinator's and the Super Admin's to change. A category's
 * name shows on every vendor of it, so a write reads the vendors again too. The routes answer 404 while weddings
 * are off.
 */

const PATH = "/vendors-admin/categories";
export const VENDOR_CATEGORIES_QUERY_KEY = ["vendors-admin", "categories"] as const;

/** Every category in its order, retired ones included. */
export function useVendorCategories({ enabled = true }: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<VendorCategoryList>({
    queryKey: VENDOR_CATEGORIES_QUERY_KEY,
    queryFn: ({ signal }) => api.get(PATH, vendorCategoryList, signal),
    enabled,
  });
}

function useRefresh(): () => void {
  const queryClient = useQueryClient();
  const readVendorsAgain = useReadVendorsAgain();
  return () => {
    void queryClient.invalidateQueries({ queryKey: VENDOR_CATEGORIES_QUERY_KEY });
    readVendorsAgain();
  };
}

/** Add a category, last in the order; its key comes from the name and never changes. */
export function useCreateVendorCategory() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<VendorCategoryView, Error, VendorCategoryCreateRequest>({
    mutationFn: (body) => api.request(PATH, { method: "POST", body, schema: vendorCategoryView }),
    onSuccess: refresh,
  });
}

/** Rename a category, move it, or retire it; the vendors that have it keep it. */
export function useUpdateVendorCategory() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<VendorCategoryView, Error, ReferenceChange<VendorCategoryUpdateRequest>>({
    mutationFn: ({ id, body }) =>
      api.request(`${PATH}/${id}`, { method: "PATCH", body, schema: vendorCategoryView }),
    onSuccess: refresh,
  });
}
