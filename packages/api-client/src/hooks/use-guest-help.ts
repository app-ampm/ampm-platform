import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  guestHelpCounts,
  guestHelpItem,
  guestHelpPage,
  guestHelpPeople,
  type GuestHelpCounts,
  type GuestHelpItem,
  type GuestHelpPeople,
  type GuestHelpView,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * The guests of a wedding who need its team (TW-57, D-370): whom the list does not know, whose link has stopped, and
 * what a household asks. Every write answers with the one it changed, and has the list and its counts read again; a
 * refused one does too, since somebody else may have settled it first.
 */

const pathOf = (projectId: string): string => `${WEDDINGS_PATH}/${projectId}/guest-help`;
const keyOf = (projectId: string) => [...WEDDINGS_QUERY_KEY, projectId, "guest-help"] as const;

interface ReadOptions {
  readonly enabled?: boolean | undefined;
}

/**
 * Those who wait, the longest waiting first; the reader's own among them; or the settled ones, the newest first.
 *
 *   const calls = useGuestHelp(projectId, "open");
 */
export function useGuestHelp(
  projectId: string,
  view: GuestHelpView,
  options: CursorListOptions = {},
) {
  const api = useApiClient();
  return useCursorList<GuestHelpItem>(
    [...keyOf(projectId), "list", view],
    (cursor, signal) => {
      const asked = new URLSearchParams({ view, ...(cursor ? { cursor } : {}) });
      return api.get(`${pathOf(projectId)}?${asked.toString()}`, guestHelpPage, signal);
    },
    options,
  );
}

/** How many wait, and how many of those the reader has. */
export function useGuestHelpCounts(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<GuestHelpCounts>({
    queryKey: [...keyOf(projectId), "counts"],
    queryFn: ({ signal }) => api.get(`${pathOf(projectId)}/counts`, guestHelpCounts, signal),
    enabled,
  });
}

export function useGuestHelpItem(projectId: string, helpId: string) {
  const api = useApiClient();
  return useQuery<GuestHelpItem>({
    queryKey: [...keyOf(projectId), helpId],
    queryFn: ({ signal }) => api.get(`${pathOf(projectId)}/${helpId}`, guestHelpItem, signal),
  });
}

/** Whom one can be given to, those on the wedding first. */
export function useGuestHelpPeople(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<GuestHelpPeople>({
    queryKey: [...keyOf(projectId), "people"],
    queryFn: ({ signal }) => api.get(`${pathOf(projectId)}/people`, guestHelpPeople, signal),
    enabled,
  });
}

function useHelpWrite<Given>(
  projectId: string,
  helpId: string,
  how: "give" | "match" | "sort" | "close",
  bodyOf: (given: Given) => object,
) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<GuestHelpItem, Error, Given>({
    mutationFn: (given) =>
      api.request(`${pathOf(projectId)}/${helpId}/${how}`, {
        method: "POST",
        body: bodyOf(given),
        schema: guestHelpItem,
      }),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: keyOf(projectId) }),
  });
}

/** Take one, by the reader's own id, or give it to somebody else, who is told. */
export const useGiveGuestHelp = (projectId: string, helpId: string) =>
  useHelpWrite<string>(projectId, helpId, "give", (userId) => ({ userId }));

/** Says whose household somebody is, by its id: their name and number open it from then on. */
export const useMatchGuestHelp = (projectId: string, helpId: string) =>
  useHelpWrite<string>(projectId, helpId, "match", (householdId) => ({ householdId }));

/** What a household asked is done, with a note for the team or null. */
export const useSortGuestHelp = (projectId: string, helpId: string) =>
  useHelpWrite<string | null>(projectId, helpId, "sort", (note) => ({ note }));

/** Closes one with the reason; one that was matched is not theirs any more. */
export const useCloseGuestHelp = (projectId: string, helpId: string) =>
  useHelpWrite<string>(projectId, helpId, "close", (note) => ({ note }));
