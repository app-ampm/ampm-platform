import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  functionTypeList,
  functionTypeView,
  type FunctionTypeCreateRequest,
  type FunctionTypeList,
  type FunctionTypeUpdateRequest,
  type FunctionTypeView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import type { ReferenceChange } from "./use-reference-data";
import { WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * The kinds of function AMPM plans (TW-93), the Super Admin's to change. A kind's name shows on every
 * function of it, so a write reads the weddings again too. The routes answer 404 while weddings are off.
 */

const PATH = "/projects-admin/function-types";
export const FUNCTION_TYPES_QUERY_KEY = ["projects-admin", "function-types"] as const;

/** Every kind in its order, retired ones included. */
export function useFunctionTypes({ enabled = true }: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<FunctionTypeList>({
    queryKey: FUNCTION_TYPES_QUERY_KEY,
    queryFn: ({ signal }) => api.get(PATH, functionTypeList, signal),
    enabled,
  });
}

function useRefresh(): () => void {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of [FUNCTION_TYPES_QUERY_KEY, WEDDINGS_QUERY_KEY]) {
      void queryClient.invalidateQueries({ queryKey });
    }
  };
}

/** Add a kind, last in the order; its key comes from the name and never changes. */
export function useCreateFunctionType() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<FunctionTypeView, Error, FunctionTypeCreateRequest>({
    mutationFn: (body) => api.request(PATH, { method: "POST", body, schema: functionTypeView }),
    onSuccess: refresh,
  });
}

/** Rename a kind, move it, or retire it; the functions that have it keep it. */
export function useUpdateFunctionType() {
  const api = useApiClient();
  const refresh = useRefresh();
  return useMutation<FunctionTypeView, Error, ReferenceChange<FunctionTypeUpdateRequest>>({
    mutationFn: ({ id, body }) =>
      api.request(`${PATH}/${id}`, { method: "PATCH", body, schema: functionTypeView }),
    onSuccess: refresh,
  });
}
