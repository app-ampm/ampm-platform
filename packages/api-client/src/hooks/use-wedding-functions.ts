import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  functionOptions,
  weddingFunction,
  weddingFunctionList,
  type FunctionOptions,
  type WeddingFunction,
  type WeddingFunctionCreateInput,
  type WeddingFunctionList,
  type WeddingFunctionLogisticsRequest,
  type WeddingFunctionLookRequest,
  type WeddingFunctionUpdateInput,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { readTasksAgain } from "./use-tasks";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./use-weddings";

/*
 * A wedding's functions as its team works them (TW-34, TW-35). One write answers with the function as it then
 * stands, and the list and what the form offers are read again. One that is refused has them read again too,
 * since someone else may have cancelled it, or moved the wedding, first.
 */

/** Everything read about one wedding's functions hangs under this, its programmes included. */
export const functionsKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "functions"] as const;
export const functionsPath = (projectId: string) => `${WEDDINGS_PATH}/${projectId}/functions`;

interface ReadOptions {
  readonly enabled?: boolean;
}

/**
 * A wedding's functions by day, then by the time they start; cancelled ones stay among them.
 *
 *   const functions = useWeddingFunctions(wedding.id, { enabled: canRead });
 */
export function useWeddingFunctions(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<WeddingFunctionList>({
    queryKey: functionsKey(projectId),
    queryFn: ({ signal }) => api.get(functionsPath(projectId), weddingFunctionList, signal),
    enabled,
  });
}

/** One function of a wedding (TW-35). */
export function useWeddingFunction(projectId: string, functionId: string) {
  const api = useApiClient();
  return useQuery<WeddingFunction>({
    queryKey: [...functionsKey(projectId), functionId],
    queryFn: ({ signal }) =>
      api.get(`${functionsPath(projectId)}/${functionId}`, weddingFunction, signal),
  });
}

/**
 * What the function form offers: the kinds in use, and each place the wedding could hold one. Only for
 * someone who may add a function.
 */
export function useFunctionOptions(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<FunctionOptions>({
    queryKey: [...functionsKey(projectId), "options"],
    queryFn: ({ signal }) =>
      api.get(`${functionsPath(projectId)}/options`, functionOptions, signal),
    enabled,
  });
}

interface FunctionWrite {
  readonly method: "POST" | "PATCH";
  /** Under the wedding's functions: nothing, `/<id>`, `/<id>/cancel`. */
  readonly path?: string;
  readonly body?: object;
}

/** One write to a function, put on its page as it is answered. */
function useFunctionWrite<Given>(projectId: string, write: (given: Given) => FunctionWrite) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const readAgain = () => void queryClient.invalidateQueries({ queryKey: functionsKey(projectId) });
  return useMutation<WeddingFunction, Error, Given>({
    mutationFn: (given) => {
      const { path = "", ...sent } = write(given);
      return api.request(`${functionsPath(projectId)}${path}`, {
        ...sent,
        schema: weddingFunction,
      });
    },
    onSuccess: (answer) => {
      queryClient.setQueryData([...functionsKey(projectId), answer.id], answer);
      readAgain();
      // A new day or place has those it touches look again (D-327).
      readTasksAgain(queryClient);
    },
    onError: readAgain,
  });
}

/**
 * Add a function: only its kind, its name and its day must be given. A refusal names each field.
 *
 *   const add = useAddFunction(wedding.id);
 *   add.mutate({ functionTypeId, name: "Sangeet", functionDate: "2027-11-21" });
 */
export function useAddFunction(projectId: string) {
  return useFunctionWrite<WeddingFunctionCreateInput>(projectId, (body) => ({
    method: "POST",
    body,
  }));
}

/** Edit a function: only the fields sent change, and its venue is sent whole, the kind with the place. */
export function useUpdateFunction(projectId: string, functionId: string) {
  return useFunctionWrite<WeddingFunctionUpdateInput>(projectId, (body) => ({
    method: "PATCH",
    path: `/${functionId}`,
    body,
  }));
}

/** Change how a function looks: what Creative may edit of it, and nothing else. */
export function useUpdateFunctionLook(projectId: string, functionId: string) {
  return useFunctionWrite<WeddingFunctionLookRequest>(projectId, (body) => ({
    method: "PATCH",
    path: `/${functionId}/look`,
    body,
  }));
}

/** Change a function's logistics notes: what Hospitality may edit of it, and nothing else. */
export function useUpdateFunctionLogistics(projectId: string, functionId: string) {
  return useFunctionWrite<WeddingFunctionLogisticsRequest>(projectId, (body) => ({
    method: "PATCH",
    path: `/${functionId}/logistics`,
    body,
  }));
}

/** Confirm a function: its wedding's Project Manager only. */
export function useConfirmFunction(projectId: string, functionId: string) {
  return useFunctionWrite<void>(projectId, () => ({
    method: "POST",
    path: `/${functionId}/confirm`,
  }));
}

/** Cancel a function for good. Its record stays, with the date, and takes no more changes (AC-07.4). */
export function useCancelFunction(projectId: string, functionId: string) {
  return useFunctionWrite<void>(projectId, () => ({
    method: "POST",
    path: `/${functionId}/cancel`,
  }));
}

/** Take off a function added by mistake, while it is still planned. */
export function useRemoveFunction(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<WeddingFunctionList, Error, string>({
    mutationFn: (functionId) =>
      api.request(`${functionsPath(projectId)}/${functionId}`, {
        method: "DELETE",
        schema: weddingFunctionList,
      }),
    onSuccess: (functions, functionId) => {
      queryClient.setQueryData(functionsKey(projectId), functions);
      queryClient.removeQueries({ queryKey: [...functionsKey(projectId), functionId] });
    },
    onError: () => void queryClient.invalidateQueries({ queryKey: functionsKey(projectId) }),
  });
}
