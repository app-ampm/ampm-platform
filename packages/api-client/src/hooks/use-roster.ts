import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  documentLinkView,
  weddingRoster,
  type DocumentLinkView,
  type ShiftCreateInput,
  type ShiftMoveRequest,
  type ShiftUpdateRequest,
  type WeddingRoster,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { rosterKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * Who of AMPM's is where at a wedding, and when (TW-72, D-409). Each write answers with all of it: the whole roster for
 * whoever writes it, their own times for everybody else.
 */

const pathOf = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/roster`;

/** The wedding's roster, or the reader's own times on it. */
export function useRoster(projectId: string) {
  const api = useApiClient();
  return useQuery<WeddingRoster>({
    queryKey: rosterKey(projectId),
    queryFn: ({ signal }) => api.get(pathOf(projectId), weddingRoster, signal),
  });
}

interface RosterWrite {
  readonly method: "POST" | "PATCH" | "PUT";
  /** After the roster's own address. */
  readonly path: string;
  readonly body?: object;
}

function useRosterWrite<Given>(projectId: string, write: (given: Given) => RosterWrite) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = rosterKey(projectId);
  return useMutation<WeddingRoster, Error, Given>({
    mutationFn: (given) => {
      const { path, ...sent } = write(given);
      return api.request(`${pathOf(projectId)}${path}`, { ...sent, schema: weddingRoster });
    },
    onSuccess: (roster) => void queryClient.setQueryData(queryKey, roster),
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/**
 * Put somebody on a shift. They hear of it when everyone is sent their times.
 *
 *   const add = useAddShift(wedding.id);
 *   add.mutate({ userId, functionId, role: "design", startsAt, endsAt, notes: null });
 */
export const useAddShift = (projectId: string) =>
  useRosterWrite<ShiftCreateInput>(projectId, (body) => ({
    method: "POST",
    path: "/shifts",
    body,
  }));

export interface ShiftEdit {
  readonly shiftId: string;
  readonly change: ShiftUpdateRequest;
}
/** Change a shift, or give it to somebody else. */
export const useChangeShift = (projectId: string) =>
  useRosterWrite<ShiftEdit>(projectId, ({ shiftId, change }) => ({
    method: "PATCH",
    path: `/shifts/${shiftId}`,
    body: change,
  }));

export interface ShiftMove {
  readonly shiftId: string;
  readonly move: ShiftMoveRequest;
}
/** Say where a shift is: taken off, put back, on duty or gone. */
export const useMoveShift = (projectId: string) =>
  useRosterWrite<ShiftMove>(projectId, ({ shiftId, move }) => ({
    method: "PUT",
    path: `/shifts/${shiftId}/status`,
    body: move,
  }));

/** Send everyone their times: those for whom something is new. */
export const useSendTimes = (projectId: string) =>
  useRosterWrite<void>(projectId, () => ({ method: "POST", path: "/sendings" }));

/** Have the roster made into a PDF, and mint a 15-minute link to it: once per press. */
export function useRosterLink(projectId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, void>({
    mutationFn: async () => {
      const path = `${pathOf(projectId)}/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
