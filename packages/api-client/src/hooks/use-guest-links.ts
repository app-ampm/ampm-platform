import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  guestLink,
  guestLinkPage,
  type GuestLink,
  type GuestLinkCreateInput,
  type GuestLinksQuery,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { guestLinksKey, guestLinksPath } from "./guest-message-keys";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";

/*
 * The links guests answer from, as the team hands them out (TW-54, D-364): a household has one at a time, and so has
 * each side and the whole wedding.
 */

/** Which of a wedding's links: the shared ones or the households' own, and where they are. */
export type GuestLinksOf = Pick<GuestLinksQuery, "kind" | "state">;

/**
 * A wedding's links, the newest first.
 *
 *   const shared = useGuestLinks(projectId, { kind: "shared", state: "open" });
 */
export function useGuestLinks(
  projectId: string,
  { kind, state }: GuestLinksOf,
  options: CursorListOptions = {},
) {
  const api = useApiClient();
  return useCursorList<GuestLink>(
    [...guestLinksKey(projectId), "list", { kind, state }],
    (cursor, signal) => {
      const asked = new URLSearchParams({
        ...(kind && { kind }),
        ...(state && { state }),
        ...(cursor && { cursor }),
      });
      return api.get(`${guestLinksPath(projectId)}?${asked.toString()}`, guestLinkPage, signal);
    },
    options,
  );
}

/**
 * The link a household has now, one past its last day too; null while it has none that was not stopped.
 *
 *   const link = useHouseholdLink(projectId, household.id).data;
 */
export function useHouseholdLink(projectId: string, householdId: string) {
  const api = useApiClient();
  return useQuery<GuestLink | null>({
    queryKey: [...guestLinksKey(projectId), "household", householdId],
    queryFn: async ({ signal }) => {
      const path = `${guestLinksPath(projectId)}?householdId=${householdId}`;
      const { items } = await api.get(path, guestLinkPage, signal);
      return items.find(({ state }) => state !== "stopped") ?? null;
    },
  });
}

/** What is done to a link: a first one made, another put in its place, stopped, or given another last day. */
export type GuestLinkChange =
  | { readonly what: "make"; readonly link: GuestLinkCreateInput }
  | { readonly what: "replace" | "stop"; readonly id: string }
  | { readonly what: "lastDay"; readonly id: string; readonly lastDay: string | null };

function requestOf(change: GuestLinkChange) {
  switch (change.what) {
    case "make":
      return { path: "", method: "POST", body: change.link } as const;
    case "lastDay":
      return { path: `/${change.id}`, method: "PATCH", body: { lastDay: change.lastDay } } as const;
    default:
      return { path: `/${change.id}/${change.what}`, method: "POST", body: {} } as const;
  }
}

/**
 * Changes a wedding's links; every change answers with the link as it is now.
 *
 *   const change = useChangeGuestLink(projectId);
 *   change.mutate({ what: "make", link: { scope: "side", side: "bride" } });
 */
export function useChangeGuestLink(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<GuestLink, Error, GuestLinkChange>({
    mutationFn: (change) => {
      const { path, method, body } = requestOf(change);
      return api.request(`${guestLinksPath(projectId)}${path}`, {
        method,
        body,
        schema: guestLink,
      });
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: guestLinksKey(projectId) }),
  });
}
