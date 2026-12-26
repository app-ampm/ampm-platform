import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  documentLinkView,
  weddingRoster,
  type DocumentLinkView,
  type Shift,
  type ShiftCreateInput,
  type ShiftMoveRequest,
  type ShiftStatus,
  type ShiftUpdateRequest,
  type WeddingRoster,
} from "@ampm/core";

import type { ThroughPhone } from "../client";
import { useApiClient } from "../provider";
import { isThroughPhone, throughPhone } from "../through-phone";
import type { LiveReadOptions } from "./use-travel";

import { rosterKey, TEAM_TODAY_QUERY_KEY, WEDDINGS_PATH } from "./wedding-keys";

/*
 * Who of AMPM's is where at a wedding, and when (TW-72, D-409). Each write answers with all of it: the whole roster for
 * whoever writes it, their own times for everybody else.
 */

const pathOf = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/roster`;

/** The wedding's roster, or the reader's own times on it. */
export function useRoster(projectId: string, { refetchInterval }: LiveReadOptions = {}) {
  const api = useApiClient();
  return useQuery<WeddingRoster>({
    queryKey: rosterKey(projectId),
    queryFn: ({ signal }) => api.get(pathOf(projectId), weddingRoster, signal),
    refetchInterval: refetchInterval ?? false,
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

export interface DutyMark {
  /** The shift as it is on the screen. */
  readonly shift: Pick<Shift, "id" | "status" | "version">;
  readonly status: Extract<ShiftStatus, "on_duty" | "off_duty" | "confirmed">;
}
/**
 * Say that somebody is there, or that they went (D-421): the reader of themselves, or whoever writes the roster of anybody.
 * It works without a signal on a phone that keeps the wedding.
 *
 *   const mark = useMarkDuty(wedding.id);
 *   mark.mutate({ shift, status: "on_duty" });
 */
export function useMarkDuty(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<WeddingRoster | ThroughPhone, Error, DutyMark>({
    mutationFn: async ({ shift: { id, status: seen, version }, status }) => {
      const of = { kind: "shift_move", projectId, recordId: id, seen } as const;
      const onPhone = await throughPhone(api, () => ({ ...of, body: { status } }));
      if (onPhone) return onPhone;
      const path = `${pathOf(projectId)}/shifts/${id}/status`;
      const body = { status, version };
      return api.request(path, { method: "PUT", body, schema: weddingRoster });
    },
    onSuccess: (roster) => {
      if (isThroughPhone(roster)) return;
      queryClient.setQueryData(rosterKey(projectId), roster);
      void queryClient.invalidateQueries({ queryKey: TEAM_TODAY_QUERY_KEY });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: rosterKey(projectId) });
      void queryClient.invalidateQueries({ queryKey: TEAM_TODAY_QUERY_KEY });
    },
  });
}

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
