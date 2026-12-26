import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  closingList,
  type ClosingAnswerRequest,
  type ClosingAskRequest,
  type ClosingKey,
  type ClosingList,
  type ClosingTickRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import type { LiveReadOptions } from "./use-travel";
import { closingListKey, WEDDINGS_PATH } from "./wedding-keys";

/* What is settled before a wedding is closed (TW-45, D-427). Every change answers with the whole list. */

const path = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/closing-list`;

/**
 * The reader's items of a wedding's closing list, and how many of all of them are settled. What is open of each comes from
 * the wedding's other records, so it is read again at each opening.
 *
 *   const { data } = useClosingList(wedding.id);
 */
export function useClosingList(projectId: string, { enabled = true }: LiveReadOptions = {}) {
  const api = useApiClient();
  return useQuery<ClosingList>({
    queryKey: closingListKey(projectId),
    queryFn: ({ signal }) => api.get(path(projectId), closingList, signal),
    enabled,
    staleTime: 0,
  });
}

/** One change of an item: `to` says where it goes. A refusal has the list read again, since something of it changed. */
function useClosingChange<Given extends { readonly key: ClosingKey }>(
  projectId: string,
  to: (given: Omit<Given, "key">) => {
    readonly method: "PUT" | "POST" | "DELETE";
    readonly part?: string;
    readonly body?: object;
  },
) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = closingListKey(projectId);
  return useMutation<ClosingList, Error, Given>({
    mutationFn: ({ key, ...given }) => {
      const { method, part = "", body } = to(given);
      const options = { method, ...(body && { body }), schema: closingList };
      return api.request(`${path(projectId)}/${key}${part}`, options);
    },
    onSuccess: (list) => queryClient.setQueryData(queryKey, list),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

type Of<Request> = Request & { readonly key: ClosingKey };

/**
 * Tick an item, or take the tick back.
 *
 *   tick.mutate({ key: "departures", isTicked: true, version: item.version });
 */
export const useTickClosing = (projectId: string) =>
  useClosingChange<Of<ClosingTickRequest>>(projectId, (body) => ({ method: "PUT", body }));

/** Ask a Super Admin to close the wedding with this item open. */
export const useAskClosingLeave = (projectId: string) =>
  useClosingChange<Of<ClosingAskRequest>>(projectId, (body) => ({
    ...{ method: "POST", part: "/exception", body },
  }));

/** A Super Admin's answer to that. */
export const useAnswerClosingLeave = (projectId: string) =>
  useClosingChange<Of<ClosingAnswerRequest>>(projectId, (body) => ({
    ...{ method: "POST", part: "/exception/answer", body },
  }));

/** Takes back what was asked, or, for a Super Admin, what was allowed. */
export const useTakeBackClosingLeave = (projectId: string) =>
  useClosingChange<{ readonly key: ClosingKey }>(projectId, () => ({
    ...{ method: "DELETE", part: "/exception" },
  }));
