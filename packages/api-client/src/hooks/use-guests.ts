import { useMutation, useQuery } from "@tanstack/react-query";
import {
  guestCounts,
  guestInvitesResponse,
  guestPage,
  type GuestCounts,
  type GuestCountsQuery,
  type GuestInvitesInput,
  type GuestInvitesResponse,
  type GuestListItem,
  type GuestListQuery,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { GUESTS_PATH, GUESTS_QUERY_KEY, useReadGuestsAgain, weddingGuestsPath } from "./guest-keys";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";

/*
 * The guests of the weddings in lists (TW-50, D-354), over every wedding the reader is on or one of them. The routes
 * answer 404 while the guest list is off.
 */

export { GUESTS_PATH, GUESTS_QUERY_KEY };

/** The list's filters; the cursor is the hook's own. */
export type GuestsQuery = Partial<Omit<GuestListQuery, "cursor">>;

function addressOf(path: string, given: Readonly<Record<string, string | undefined>>): string {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(given)) {
    if (value) params.set(key, value);
  }
  const words = params.toString();
  return words ? `${path}?${words}` : path;
}

/** What the list and its counts are both narrowed by, in a fixed order. */
const filtersOf = (query: GuestCountsQuery) => {
  const { projectId, search, tier, dietaryPreference, source, functionId, attendance } = query;
  return { projectId, search, tier, dietaryPreference, source, functionId, attendance };
};

/**
 * The list's address for its filters, only those given.
 *
 * @example
 * guestsPath({ side: "bride" }); // "/guests-admin/guests?side=bride&limit=100"
 */
export function guestsPath(query: GuestsQuery & { readonly cursor?: string | undefined }): string {
  const { side, sort, cursor, limit = 100 } = query;
  return addressOf(GUESTS_PATH, { ...filtersOf(query), side, sort, cursor, limit: String(limit) });
}

/**
 * The guests, by name or by household. Only a reader of replies may ask by function or by answer.
 *
 *   const guests = useGuests({ projectId, side: "bride", search });
 */
export function useGuests(query: GuestsQuery = {}, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<GuestListItem>(
    [...GUESTS_QUERY_KEY, "list", query],
    (cursor, signal) => api.get(guestsPath({ ...query, cursor }), guestPage, signal),
    options,
  );
}

/** How many guests the same filters leave: in all, on each side, with each kind of food. */
export function useGuestCounts(
  query: GuestCountsQuery = {},
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  const path = addressOf(`${GUESTS_PATH}/counts`, filtersOf(query));
  return useQuery<GuestCounts>({
    queryKey: [...GUESTS_QUERY_KEY, "counts", query],
    queryFn: ({ signal }) => api.get(path, guestCounts, signal),
    enabled,
  });
}

/**
 * Ask guests of one wedding to its functions, or take them off: those named, or everyone the filters leave. It
 * changes for all of them, or for none.
 */
export function useInviteGuests(projectId: string) {
  const api = useApiClient();
  const readAgain = useReadGuestsAgain(projectId);
  return useMutation<GuestInvitesResponse, Error, GuestInvitesInput>({
    mutationFn: (body) =>
      api.request(`${weddingGuestsPath(projectId)}/functions`, {
        method: "POST",
        body,
        schema: guestInvitesResponse,
      }),
    onSettled: readAgain,
  });
}
