import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  weddingAccountOptionList,
  weddingAccountSetup,
  weddingLeadOptionList,
  weddingProjectCounts,
  weddingProjectCreateResponse,
  weddingProjectPage,
  weddingProjectStaffView,
  type WeddingAccountOptionList,
  type WeddingAccountSetup,
  type WeddingLeadOptionList,
  type WeddingProjectCounts,
  type WeddingProjectCreateInput,
  type WeddingProjectCreateResponse,
  type WeddingProjectListQuery,
  type WeddingProjectStaffView,
  type WeddingProjectSummary,
  type WeddingProjectUpdateRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { ME_QUERY_KEY } from "./use-me";
import { CLIENT_SAVED_HOTELS_QUERY_KEY } from "./use-client-saved-hotels";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";
import { STAFF_ENQUIRIES_QUERY_KEY } from "./use-staff-enquiries";
import { STAFF_SERVICE_AGREEMENTS_QUERY_KEY } from "./use-staff-service-agreements";
import { readTasksAgain } from "./use-tasks";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * Weddings as staff work them (`/projects-admin/weddings`, D-304). Every route answers 404 while the
 * `weddings` switch is off, so a screen shows its "not here" state rather than an error.
 */

export { WEDDINGS_PATH, WEDDINGS_QUERY_KEY };
/** What the create screen asks; outside WEDDINGS_QUERY_KEY, since an edit to a wedding changes none of it. */
export const WEDDING_SETUP_QUERY_KEY = ["projects-admin", "wedding-setup"] as const;

/** The list's filters; the cursor is the hook's own. */
export type WeddingsQuery = Partial<Omit<WeddingProjectListQuery, "cursor">>;

/**
 * The list's address for its filters, only those given, in a fixed order.
 *
 * @example
 * weddingsPath({ view: "coming_up" }); // "/projects-admin/weddings?view=coming_up&limit=50"
 */
export function weddingsPath(
  query: WeddingsQuery & { readonly cursor?: string | undefined },
): string {
  const params = new URLSearchParams();
  const { view, status, accountId, leadUserId, destinationId, month, search } = query;
  const { cursor, limit = 50 } = query;
  const given = { view, status, accountId, leadUserId, destinationId, month, search };
  for (const [key, value] of Object.entries(given)) {
    if (value) params.set(key, value);
  }
  if (cursor) params.set("cursor", cursor);
  params.set("limit", String(limit));
  return `${WEDDINGS_PATH}?${params.toString()}`;
}

/**
 * The weddings the reader may see (TW-30), soonest first: every one, or only those they are on.
 *
 *   const weddings = useWeddings({ view: "coming_up" }, { keepPreviousData: true });
 */
export function useWeddings(query: WeddingsQuery = {}, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<WeddingProjectSummary>(
    [...WEDDINGS_QUERY_KEY, "list", query],
    (cursor, signal) => api.get(weddingsPath({ ...query, cursor }), weddingProjectPage, signal),
    options,
  );
}

/**
 * How many weddings each way of looking at the list holds, for the reader.
 *
 *   const counts = useWeddingCounts().data; // { comingUp: 15, mine: 6, closing: 3, finished: 41 }
 */
export function useWeddingCounts() {
  const api = useApiClient();
  return useQuery<WeddingProjectCounts>({
    queryKey: [...WEDDINGS_QUERY_KEY, "counts"],
    queryFn: ({ signal }) => api.get(`${WEDDINGS_PATH}/counts`, weddingProjectCounts, signal),
  });
}

/**
 * One wedding (TW-32). `internalNotes` is missing, not null, for a role that may not read them. With
 * `enabled: false` it asks nothing, for a page that has a wedding only sometimes.
 *
 *   const wedding = useWedding(projectId);
 */
export function useWedding(projectId: string, options: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<WeddingProjectStaffView>({
    queryKey: [...WEDDINGS_QUERY_KEY, projectId],
    queryFn: ({ signal }) =>
      api.get(`${WEDDINGS_PATH}/${projectId}`, weddingProjectStaffView, signal),
    enabled: options.enabled ?? true,
  });
}

/**
 * Create a wedding (TW-31): send only what was filled in, the server fills in the rest. Leaving `link`
 * out takes every record of the client's that is on no wedding yet. A refusal names each field.
 *
 *   const create = useCreateWedding();
 *   create.mutate(form, { onSuccess: ({ projectId }) => router.replace(`/weddings/${projectId}`) });
 */
export function useCreateWedding() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<WeddingProjectCreateResponse, Error, WeddingProjectCreateInput>({
    mutationFn: (body) =>
      api.request(WEDDINGS_PATH, { method: "POST", body, schema: weddingProjectCreateResponse }),
    onSuccess: () => {
      // The records it took with it now belong to a wedding, wherever they are listed, and whoever made
      // it may be on its team, which `/me` lists.
      for (const queryKey of [
        ME_QUERY_KEY,
        WEDDINGS_QUERY_KEY,
        WEDDING_SETUP_QUERY_KEY,
        STAFF_ENQUIRIES_QUERY_KEY,
        STAFF_SERVICE_AGREEMENTS_QUERY_KEY,
        CLIENT_SAVED_HOTELS_QUERY_KEY,
      ]) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}

/**
 * Edit a wedding: only the fields sent change. The answer is the wedding as it now stands.
 *
 *   const update = useUpdateWedding(wedding.id);
 *   update.mutate({ guestEstimate: 350 });
 */
export function useUpdateWedding(projectId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<WeddingProjectStaffView, Error, WeddingProjectUpdateRequest>({
    mutationFn: (body) =>
      api.request(`${WEDDINGS_PATH}/${projectId}`, {
        method: "PATCH",
        body,
        schema: weddingProjectStaffView,
      }),
    onSuccess: (wedding) => {
      queryClient.setQueryData([...WEDDINGS_QUERY_KEY, projectId], wedding);
      // Whoever is given it to run is on its team.
      for (const part of [["list"], ["counts"], [projectId, "team"]]) {
        void queryClient.invalidateQueries({ queryKey: [...WEDDINGS_QUERY_KEY, ...part] });
      }
      // New dates have those they touch look again (D-327).
      readTasksAgain(queryClient);
    },
  });
}

/** The fewest letters the client picker searches with; the server refuses fewer. */
export const WEDDING_ACCOUNT_SEARCH_MIN = 2;

/**
 * Clients by name for the create screen, twenty at most; asks nothing until there are two letters.
 *
 *   const clients = useWeddingAccounts(search);
 */
export function useWeddingAccounts(search: string) {
  const api = useApiClient();
  const words = search.trim();
  return useQuery<WeddingAccountOptionList>({
    queryKey: [...WEDDING_SETUP_QUERY_KEY, "accounts", words],
    queryFn: ({ signal }) =>
      api.get(
        `${WEDDINGS_PATH}/setup/accounts?search=${encodeURIComponent(words)}`,
        weddingAccountOptionList,
        signal,
      ),
    enabled: words.length >= WEDDING_ACCOUNT_SEARCH_MIN,
  });
}

/**
 * The chosen client's rough dates and the records a new wedding would take with it.
 *
 *   const setup = useWeddingAccountSetup(accountId); // idle until a client is chosen
 */
export function useWeddingAccountSetup(accountId: string | null) {
  const api = useApiClient();
  return useQuery<WeddingAccountSetup>({
    queryKey: [...WEDDING_SETUP_QUERY_KEY, "account", accountId],
    queryFn: ({ signal }) =>
      api.get(`${WEDDINGS_PATH}/setup/accounts/${accountId}`, weddingAccountSetup, signal),
    enabled: accountId !== null,
  });
}

/** Who can be given a wedding to lead, by name. */
export function useWeddingLeads() {
  const api = useApiClient();
  return useQuery<WeddingLeadOptionList>({
    queryKey: [...WEDDING_SETUP_QUERY_KEY, "leads"],
    queryFn: ({ signal }) => api.get(`${WEDDINGS_PATH}/setup/leads`, weddingLeadOptionList, signal),
  });
}
