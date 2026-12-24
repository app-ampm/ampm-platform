import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  clientRequestCounts,
  clientRequestDetail,
  clientRequestList,
  clientRequestMessage,
  clientRequestMessagePage,
  type ClientRequest,
  type ClientRequestCounts,
  type ClientRequestCreateInput,
  type ClientRequestDetail,
  type ClientRequestListInput,
  type ClientRequestMessage,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";

/*
 * What a wedding's family asks of AMPM (CP-36, CP-37, slice 2d): a question, a change or help. Either of its
 * representatives reads every one and may write in it; `canReply` and `canWithdraw` say what this reader may
 * do now.
 */

const CLIENT_REQUESTS_QUERY_KEY = ["client-requests"] as const;
const PATH = "/client-requests";

const requestKey = (requestId: string) => [...CLIENT_REQUESTS_QUERY_KEY, requestId] as const;

/** Which requests to list; the pages are the list's own. */
export type ClientRequestsQuery = Omit<ClientRequestListInput, "cursor" | "limit">;

function searchOf(query: ClientRequestsQuery, cursor?: string): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...query, cursor }))
    if (value) params.set(key, value);
  const search = params.toString();
  return search ? `?${search}` : "";
}

/** Everything of theirs is read again: a request moves between the lists, the counts and its own page. */
const readAgain = (queryClient: QueryClient) =>
  queryClient.invalidateQueries({ queryKey: CLIENT_REQUESTS_QUERY_KEY });

/**
 * The family's requests: what AMPM still has to answer, those waiting for the family first; or what is
 * settled, newest first.
 *
 *   const open = useClientRequests({ state: "open" });
 */
export function useClientRequests(
  query: ClientRequestsQuery = {},
  options: CursorListOptions = {},
) {
  const api = useApiClient();
  return useCursorList<ClientRequest>(
    [...CLIENT_REQUESTS_QUERY_KEY, "list", query],
    (cursor, signal) => api.get(`${PATH}${searchOf(query, cursor)}`, clientRequestList, signal),
    options,
  );
}

/** How many are open, and how many of those wait for the family to write back. */
export function useClientRequestCounts(options: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<ClientRequestCounts>({
    queryKey: [...CLIENT_REQUESTS_QUERY_KEY, "counts"],
    queryFn: ({ signal }) => api.get(`${PATH}/counts`, clientRequestCounts, signal),
    enabled: options.enabled ?? true,
  });
}

/** One request in full. */
export function useClientRequest(requestId: string) {
  const api = useApiClient();
  return useQuery<ClientRequestDetail>({
    queryKey: requestKey(requestId),
    queryFn: ({ signal }) => api.get(`${PATH}/${requestId}`, clientRequestDetail, signal),
  });
}

/** What was said about it since, oldest first. What was asked is the request's own `description`. */
export function useClientRequestMessages(requestId: string) {
  const api = useApiClient();
  return useCursorList<ClientRequestMessage>(
    [...requestKey(requestId), "messages"],
    (cursor, signal) =>
      api.get(
        `${PATH}/${requestId}/messages${searchOf({}, cursor)}`,
        clientRequestMessagePage,
        signal,
      ),
  );
}

/**
 * Ask AMPM for something.
 *
 *   const ask = useAskAmpm();
 *   ask.mutate({ projectId, requestType: "question", description: "Is there parking for sixty cars?" });
 */
export function useAskAmpm() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ClientRequestDetail, Error, ClientRequestCreateInput>({
    mutationFn: (body) => api.request(PATH, { method: "POST", body, schema: clientRequestDetail }),
    onSuccess: (request) => {
      queryClient.setQueryData(requestKey(request.id), request);
      return readAgain(queryClient);
    },
  });
}

/** Write back about one. It is read again even after a refusal, since AMPM may have finished it meanwhile. */
export function useReplyToRequest(requestId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ClientRequestMessage, Error, string>({
    mutationFn: (body) =>
      api.request(`${PATH}/${requestId}/messages`, {
        method: "POST",
        body: { body },
        schema: clientRequestMessage,
      }),
    onSettled: () => readAgain(queryClient),
  });
}

/** Take one back, for whoever asked. */
export function useWithdrawRequest(requestId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<ClientRequestDetail, Error, void>({
    mutationFn: () =>
      api.request(`${PATH}/${requestId}/withdraw`, {
        method: "POST",
        schema: clientRequestDetail,
      }),
    onSuccess: (request) => queryClient.setQueryData(requestKey(requestId), request),
    onSettled: () => readAgain(queryClient),
  });
}
