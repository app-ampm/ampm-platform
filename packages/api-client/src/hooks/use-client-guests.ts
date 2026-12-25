import { useQuery } from "@tanstack/react-query";
import {
  clientGuests,
  clientHouseholdDetail,
  clientHouseholdPage,
  type ClientGuests,
  type ClientHousehold,
  type ClientHouseholdDetail,
  type ClientHouseholdQuery,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";
import { useCursorList, type CursorListResult } from "./use-cursor-list";

/*
 * A wedding's guests as its own family reads them (CP-31 to CP-33, D-377): how many come, and what each household said.
 * Read only. A guest may answer at any moment, so it is read again each time it is opened.
 */

/** Everything a family reads of one wedding's guests hangs under this, and this under their weddings. */
export const clientGuestsKey = (projectId: string) =>
  [...CLIENT_WEDDINGS_QUERY_KEY, projectId, "guests"] as const;

const guestsPath = (projectId: string) => `/projects/weddings/${projectId}/guests`;

/**
 * How many come, to the wedding and to each function; `numbers` is null while AMPM has not shown them yet.
 *
 *   const coming = useClientGuests(wedding.id).data?.numbers?.people.coming;
 */
export function useClientGuests(projectId: string) {
  const api = useApiClient();
  return useQuery<ClientGuests>({
    queryKey: clientGuestsKey(projectId),
    queryFn: ({ signal }) => api.get(guestsPath(projectId), clientGuests, signal),
    enabled: projectId !== "",
    staleTime: 0,
  });
}

/** What narrows the list of households. */
export type ClientHouseholdFilters = Partial<Pick<ClientHouseholdQuery, "search" | "reply">>;

/** Enough to fill the card; the rest come at a press. */
const HOUSEHOLDS_A_PAGE = "10";

export function clientHouseholdsPath(
  projectId: string,
  { search, reply, cursor }: ClientHouseholdFilters & { readonly cursor?: string | undefined },
): string {
  const params = new URLSearchParams({ limit: HOUSEHOLDS_A_PAGE });
  for (const [key, value] of Object.entries({ search, reply, cursor })) {
    if (value) params.set(key, value);
  }
  return `${guestsPath(projectId)}/households?${params.toString()}`;
}

/**
 * The households by name, each with where it stands, a page at a time.
 *
 *   const { items, hasMore, loadMore } = useClientHouseholds(wedding.id, { reply: "waiting" });
 */
export function useClientHouseholds(
  projectId: string,
  filters: ClientHouseholdFilters = {},
): CursorListResult<ClientHousehold> {
  const api = useApiClient();
  return useCursorList<ClientHousehold>(
    [...clientGuestsKey(projectId), "households", filters],
    (cursor, signal) =>
      api.get(clientHouseholdsPath(projectId, { ...filters, cursor }), clientHouseholdPage, signal),
    { enabled: projectId !== "", keepPreviousData: true, staleTime: 0 },
  );
}

/** One household: who is asked to what, and what they said. Asks nothing while none is open. */
export function useClientHousehold(projectId: string, householdId: string | null) {
  const api = useApiClient();
  return useQuery<ClientHouseholdDetail>({
    queryKey: [...clientGuestsKey(projectId), "household", householdId],
    queryFn: ({ signal }) =>
      api.get(`${guestsPath(projectId)}/households/${householdId}`, clientHouseholdDetail, signal),
    enabled: projectId !== "" && householdId !== null,
    staleTime: 0,
  });
}
