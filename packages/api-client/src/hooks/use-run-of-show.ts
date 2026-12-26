import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  documentLinkView,
  weddingRunOfShow,
  type Cue,
  type CueCreateInput,
  type CueMoveInput,
  type CueShiftInput,
  type CueUpdateRequest,
  type DocumentLinkView,
  type NewPhoneChange,
  type WeddingRunOfShow,
} from "@ampm/core";

import type { ThroughPhone } from "../client";
import { useApiClient } from "../provider";
import { isThroughPhone, throughPhone } from "../through-phone";
import { runOfShowKey, WEDDINGS_PATH } from "./wedding-keys";

/*
 * What happens when at a wedding's functions, and what the crew was sent of it (TW-73, D-407). Each write answers with
 * all of it. A family has no address that says there is one.
 */

const pathOf = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/run-of-show`;

/** How often a sheet is read again while its function goes on and somebody watches it. */
const LIVE_EVERY_MS = 20_000;
const isAnyOn = (sheets: WeddingRunOfShow | undefined): boolean =>
  sheets?.functions.some(({ function: fn }) => fn.wentLiveAt !== null && fn.endedAt === null) ??
  false;

/**
 * The sheet of each function, as the reader has it: their own to work on, or the version they were sent. While one of
 * them goes on it is read again every twenty seconds, since everybody at it works on the same sheet (D-420).
 */
export function useRunOfShow(projectId: string) {
  const api = useApiClient();
  return useQuery<WeddingRunOfShow>({
    queryKey: runOfShowKey(projectId),
    queryFn: ({ signal }) => api.get(pathOf(projectId), weddingRunOfShow, signal),
    refetchInterval: ({ state }) => (isAnyOn(state.data) ? LIVE_EVERY_MS : false),
  });
}

interface SheetWrite {
  readonly method: "POST" | "PATCH" | "PUT" | "DELETE";
  /** After the run of show's own address. */
  readonly path: string;
  readonly body?: object;
}

const cuesOf = (shown: WeddingRunOfShow | undefined): readonly Cue[] =>
  shown?.functions.flatMap(({ cues }) => cues ?? []) ?? [];

/** The same as a phone's list has it, from what the page shows. */
type AsChange<Given> = (given: Given, shown: WeddingRunOfShow | undefined) => NewPhoneChange | null;

function useSheetWrite<Given>(
  projectId: string,
  write: (given: Given) => SheetWrite,
  asChange: AsChange<Given> = () => null,
) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const queryKey = runOfShowKey(projectId);
  return useMutation<WeddingRunOfShow | ThroughPhone, Error, Given>({
    mutationFn: async (given) => {
      const onPhone = await throughPhone(api, () =>
        asChange(given, queryClient.getQueryData(queryKey)),
      );
      if (onPhone) return onPhone;
      const { path, ...sent } = write(given);
      return api.request(`${pathOf(projectId)}${path}`, { ...sent, schema: weddingRunOfShow });
    },
    onSuccess: (sheets) => {
      if (!isThroughPhone(sheets)) queryClient.setQueryData(queryKey, sheets);
    },
    onError: () => void queryClient.invalidateQueries({ queryKey }),
  });
}

/**
 * Add a moment to a function's sheet.
 *
 *   const add = useAddCue(wedding.id);
 *   add.mutate({ functionId, title: "Doors open", startsAt, endsAt: null, notes: null, caller: null, … });
 */
export const useAddCue = (projectId: string) =>
  useSheetWrite<CueCreateInput>(projectId, (body) => ({ method: "POST", path: "/cues", body }));

export interface CueEdit {
  readonly cueId: string;
  readonly change: CueUpdateRequest;
}
export const useChangeCue = (projectId: string) =>
  useSheetWrite<CueEdit>(projectId, ({ cueId, change }) => ({
    method: "PATCH",
    path: `/cues/${cueId}`,
    body: change,
  }));

export interface CueMove {
  readonly cueId: string;
  readonly move: CueMoveInput;
}
/**
 * Say where a moment is: on, over, skipped with the reason, or back to come. It works without a signal on a phone that
 * keeps the wedding (D-413).
 */
export const useMoveCue = (projectId: string) =>
  useSheetWrite<CueMove>(
    projectId,
    ({ cueId, move }) => ({ method: "PUT", path: `/cues/${cueId}/status`, body: move }),
    ({ cueId, move: { status, skipReason = null } }, shown) => {
      const cue = cuesOf(shown).find(({ id }) => id === cueId);
      if (!cue) return null;
      const of = { projectId, recordId: cueId, seen: cue.status };
      return { kind: "cue_move", ...of, body: { status, skipReason } };
    },
  );

/** Take a moment off, by its id. */
export const useRemoveCue = (projectId: string) =>
  useSheetWrite<string>(projectId, (cueId) => ({ method: "DELETE", path: `/cues/${cueId}` }));

/** Put the lines of a function's programme on its sheet that are not there yet, by the function's id. */
export const useTakeProgramme = (projectId: string) =>
  useSheetWrite<string>(projectId, (functionId) => ({
    method: "POST",
    path: `/functions/${functionId}/from-programme`,
  }));

export interface CueShift {
  readonly functionId: string;
  readonly shift: CueShiftInput;
}
/**
 * Move what is still to come, earlier or later: from one moment on, or all of it. From one moment on, it works without a
 * signal on a phone that keeps the wedding (D-420).
 */
export const useShiftCues = (projectId: string) =>
  useSheetWrite<CueShift>(
    projectId,
    ({ functionId, shift }) => ({
      method: "POST",
      path: `/functions/${functionId}/shift`,
      body: shift,
    }),
    ({ functionId, shift: { minutes, fromCueId = null } }, shown) => {
      const from = cuesOf(shown).find(({ id }) => id === fromCueId);
      if (!from) return null;
      const of = { projectId, recordId: from.id, seen: from.startsAt };
      return { kind: "cues_shift", ...of, body: { functionId, minutes } };
    },
  );

/** Send a function's sheet to the crew as its next version, by the function's id. */
export const useSendRunOfShow = (projectId: string) =>
  useSheetWrite<string>(projectId, (functionId) => ({
    method: "POST",
    path: `/functions/${functionId}/versions`,
  }));

/** Have a function's sheet made into a PDF, by the function's id, and mint a 15-minute link to it: once per press. */
export function useRunOfShowLink(projectId: string) {
  const api = useApiClient();
  return useMutation<DocumentLinkView, Error, string>({
    mutationFn: async (functionId) => {
      const path = `${pathOf(projectId)}/functions/${functionId}/link`;
      const link = await api.request(path, { method: "POST", schema: documentLinkView });
      return { ...link, url: api.mediaUrl(link.url) ?? link.url };
    },
  });
}
