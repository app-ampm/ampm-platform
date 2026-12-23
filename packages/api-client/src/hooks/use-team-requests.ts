import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  clientRequestAskers,
  clientRequestPeople,
  staffClientRequestCounts,
  staffClientRequestDetail,
  staffClientRequestList,
  type ClientRequestAskers,
  type ClientRequestCorrectInput,
  type ClientRequestCostRequest,
  type ClientRequestMoveRequest,
  type ClientRequestPeople,
  type ClientRequestWriteDownInput,
  type StaffClientRequest,
  type StaffClientRequestCounts,
  type StaffClientRequestDetail,
  type StaffClientRequestListInput,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { budgetKey } from "./use-budget";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";
import { readTasksAgain } from "./use-tasks";

/*
 * What the families ask, as AMPM's team works on it (TW-42, slice 2e): the queue, one of them, and what is done
 * with it. Which ones a reader has, and `can` of each, are the server's to say. Every write answers with the
 * request as it then stands, and has the lists and counts read again; a refused one does too, since somebody else
 * may have taken or answered it first.
 */

/** Everything the team reads of the families' requests hangs under this. */
export const TEAM_REQUESTS_QUERY_KEY = ["team-requests"] as const;
const PATH = "/client-requests-admin";

export const teamRequestKey = (requestId: string) =>
  [...TEAM_REQUESTS_QUERY_KEY, requestId] as const;
export const teamRequestPath = (requestId: string) => `${PATH}/requests/${requestId}`;

/** Which of them to list; the pages are the list's own. */
export type TeamRequestsQuery = Omit<StaffClientRequestListInput, "cursor">;

interface ReadOptions {
  readonly enabled?: boolean | undefined;
  readonly refetchInterval?: number | undefined;
}

function searchOf(query: StaffClientRequestListInput): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, String(value));
  const search = params.toString();
  return search ? `?${search}` : "";
}

/** Has every list, count and page of them read again. */
export const readTeamRequestsAgain = (queryClient: QueryClient): void =>
  void queryClient.invalidateQueries({ queryKey: TEAM_REQUESTS_QUERY_KEY });

/**
 * One view of the queue: what waits on AMPM unless told otherwise, the longest waiting first.
 *
 *   const requests = useTeamRequests({ projectId: wedding.id, view: "yours" });
 */
export function useTeamRequests(query: TeamRequestsQuery = {}, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<StaffClientRequest>(
    [...TEAM_REQUESTS_QUERY_KEY, "list", query],
    (cursor, signal) => {
      const asked = { ...query, ...(cursor ? { cursor } : {}) };
      return api.get(`${PATH}/requests${searchOf(asked)}`, staffClientRequestList, signal);
    },
    options,
  );
}

/** How many stand where, on one wedding or on all: the queue's headings and the menu's count (`forYou`). */
export function useTeamRequestCounts(projectId?: string, options: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<StaffClientRequestCounts>({
    queryKey: [...TEAM_REQUESTS_QUERY_KEY, "counts", projectId ?? null],
    queryFn: ({ signal }) =>
      api.get(`${PATH}/counts${searchOf({ projectId })}`, staffClientRequestCounts, signal),
    enabled: options.enabled ?? true,
    refetchInterval: options.refetchInterval ?? false,
  });
}

/** One request in full, with what this reader may do with it. */
export function useTeamRequest(requestId: string) {
  const api = useApiClient();
  return useQuery<StaffClientRequestDetail>({
    queryKey: teamRequestKey(requestId),
    queryFn: ({ signal }) => api.get(teamRequestPath(requestId), staffClientRequestDetail, signal),
  });
}

/** Whom it can be given to, those on its wedding first. */
export function useRequestPeople(requestId: string, options: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<ClientRequestPeople>({
    queryKey: [...teamRequestKey(requestId), "people"],
    queryFn: ({ signal }) =>
      api.get(`${teamRequestPath(requestId)}/people`, clientRequestPeople, signal),
    enabled: options.enabled ?? true,
  });
}

/** Those of a wedding's family one can be written down for. */
export function useRequestAskers(projectId: string, options: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<ClientRequestAskers>({
    queryKey: [...TEAM_REQUESTS_QUERY_KEY, "askers", projectId],
    queryFn: ({ signal }) =>
      api.get(`${PATH}/askers${searchOf({ projectId })}`, clientRequestAskers, signal),
    enabled: options.enabled ?? true,
  });
}

interface RequestWrite {
  readonly method: "POST" | "PATCH" | "PUT";
  /** What follows `/client-requests-admin/requests`. */
  readonly path: string;
  readonly body?: object;
}

/** One write that answers with the request, put on its page as it is answered. */
function useRequestWrite<Given>(write: (given: Given) => RequestWrite) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<StaffClientRequestDetail, Error, Given>({
    mutationFn: (given) => {
      const { path, ...sent } = write(given);
      return api.request(`${PATH}/requests${path}`, { ...sent, schema: staffClientRequestDetail });
    },
    onSuccess: (request) => {
      queryClient.setQueryData(teamRequestKey(request.id), request);
      if (!request.cost) return;
      // A yes is a promise on its line of the budget, and has those it touches look again (D-327).
      void queryClient.invalidateQueries({ queryKey: budgetKey(request.wedding.id) });
      readTasksAgain(queryClient);
    },
    onSettled: () => readTeamRequestsAgain(queryClient),
  });
}

/**
 * Take one on, or over, by its id.
 *
 *   const take = useTakeRequest();
 *   take.mutate(request.id);
 */
export function useTakeRequest() {
  return useRequestWrite<string>((id) => ({ method: "POST", path: `/${id}/take` }));
}

/** Give it to somebody else, by their id. They are told. */
export function useGiveRequest(requestId: string) {
  return useRequestWrite<string>((userId) => ({
    method: "POST",
    path: `/${requestId}/give`,
    body: { userId },
  }));
}

/**
 * Ask the family back, answer, say yes or no, or mark it done, with the words they read.
 *
 *   const move = useMoveRequest(request.id);
 *   move.mutate({ status: "answered", message: "Yes, for eighty" });
 */
export function useMoveRequest(requestId: string) {
  return useRequestWrite<ClientRequestMoveRequest>((body) => ({
    method: "POST",
    path: `/${requestId}/status`,
    body,
  }));
}

/**
 * Say what a change would cost the family, on which line of its budget, or with null that it costs nothing.
 *
 *   const setCost = useSetRequestCost(request.id);
 *   setCost.mutate({ cost: { lineId: line.id, amount } });
 */
export function useSetRequestCost(requestId: string) {
  return useRequestWrite<ClientRequestCostRequest>((body) => ({
    method: "PUT",
    path: `/${requestId}/cost`,
    body,
  }));
}

/** Put right what it is called, its kind and what it is about. */
export function useCorrectRequest(requestId: string) {
  return useRequestWrite<ClientRequestCorrectInput>((body) => ({
    method: "PATCH",
    path: `/${requestId}`,
    body,
  }));
}

/** Write down what one of the family asked for on a call. It is theirs, and they are told. */
export function useWriteRequestDown() {
  return useRequestWrite<ClientRequestWriteDownInput>((body) => ({
    method: "POST",
    path: "",
    body,
  }));
}
