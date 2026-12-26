import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import {
  weddingFamily,
  weddingFamilyInviteResponse,
  weddingFamilyOptionList,
  weddingTeam,
  weddingTeamOptionList,
  type WeddingFamily,
  type WeddingFamilyInviteResponse,
  type WeddingFamilyOptionList,
  type WeddingRepresentativeAddInput,
  type WeddingTeam,
  type WeddingTeamOptionList,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { ACCOUNTS_QUERY_KEY } from "./use-accounts";
import { ME_QUERY_KEY } from "./use-me";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/*
 * The people on a wedding (TW-33, D-309): AMPM's team, and the family's two representatives. Each write
 * answers with its list as it then stands. One that is refused has the list read again, since someone else
 * may have changed it first.
 */

type People = "team" | "family";

const peopleKey = (projectId: string, people: People) =>
  [...WEDDINGS_QUERY_KEY, projectId, people] as const;
const optionsKey = (projectId: string, people: People) =>
  [...peopleKey(projectId, people), "options"] as const;
const peoplePath = (projectId: string, people: People) => `${WEDDINGS_PATH}/${projectId}/${people}`;

/** Puts the answered list on the page, and has the choices for another read again. */
function keep(queryClient: QueryClient, projectId: string, people: People, list: unknown): void {
  queryClient.setQueryData(peopleKey(projectId, people), list);
  void queryClient.invalidateQueries({ queryKey: optionsKey(projectId, people) });
}

const readAgain = (queryClient: QueryClient, projectId: string, people: People) => (): void =>
  void queryClient.invalidateQueries({ queryKey: peopleKey(projectId, people) });

/**
 * AMPM's people on a wedding, whoever runs it first.
 *
 *   const team = useWeddingTeam(wedding.id, { enabled: canReadTeam });
 */
export function useWeddingTeam(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingTeam>({
    queryKey: peopleKey(projectId, "team"),
    queryFn: ({ signal }) => api.get(peoplePath(projectId, "team"), weddingTeam, signal),
    enabled,
  });
}

/** Who could join a wedding's team, by name. */
export function useWeddingTeamOptions(projectId: string) {
  const api = useApiClient();
  return useQuery<WeddingTeamOptionList>({
    queryKey: optionsKey(projectId, "team"),
    queryFn: ({ signal }) =>
      api.get(`${peoplePath(projectId, "team")}/options`, weddingTeamOptionList, signal),
  });
}

/** What a change of the team also changes: whose weddings `/me` lists. */
function useKeepTeam(projectId: string) {
  const queryClient = useQueryClient();
  return {
    onSuccess: (team: WeddingTeam): void => {
      keep(queryClient, projectId, "team", team);
      void queryClient.invalidateQueries({ queryKey: ME_QUERY_KEY });
    },
    onError: readAgain(queryClient, projectId, "team"),
  };
}

/**
 * Put someone at AMPM on a wedding's team: they can open it from then on, and are told.
 *
 *   const add = useAddToWeddingTeam(wedding.id);
 *   add.mutate(userId);
 */
export function useAddToWeddingTeam(projectId: string) {
  const api = useApiClient();
  return useMutation<WeddingTeam, Error, string>({
    mutationFn: (userId) =>
      api.request(peoplePath(projectId, "team"), {
        method: "POST",
        body: { userId },
        schema: weddingTeam,
      }),
    ...useKeepTeam(projectId),
  });
}

/** Take someone off a wedding's team; whoever runs it is refused until it is someone else's. */
export function useRemoveFromWeddingTeam(projectId: string) {
  const api = useApiClient();
  return useMutation<WeddingTeam, Error, string>({
    mutationFn: (userId) =>
      api.request(`${peoplePath(projectId, "team")}/${userId}`, {
        method: "DELETE",
        schema: weddingTeam,
      }),
    ...useKeepTeam(projectId),
  });
}

/**
 * Let one of the team open the guests' identity documents on this wedding, or no longer (P-5, D-392). The Super Admin's
 * alone, and only for one whose role works with them (`mayBeGivenIdentity`).
 *
 *   const allow = useLetOpenIdentity(wedding.id);
 *   allow.mutate({ userId, isAllowed: true });
 */
export function useLetOpenIdentity(projectId: string) {
  const api = useApiClient();
  return useMutation<WeddingTeam, Error, { readonly userId: string; readonly isAllowed: boolean }>({
    mutationFn: ({ userId, isAllowed }) =>
      api.request(`${peoplePath(projectId, "team")}/${userId}/identity`, {
        method: "PUT",
        body: { isAllowed },
        schema: weddingTeam,
      }),
    ...useKeepTeam(projectId),
  });
}

/**
 * The two who sign in for a wedding's family, the bride's side first.
 *
 *   const family = useWeddingFamily(wedding.id, { enabled: canReadFamily });
 */
export function useWeddingFamily(
  projectId: string,
  { enabled = true }: { readonly enabled?: boolean } = {},
) {
  const api = useApiClient();
  return useQuery<WeddingFamily>({
    queryKey: peopleKey(projectId, "family"),
    queryFn: ({ signal }) => api.get(peoplePath(projectId, "family"), weddingFamily, signal),
    enabled,
  });
}

/** The client's own people who could represent a wedding. */
export function useWeddingFamilyOptions(projectId: string) {
  const api = useApiClient();
  return useQuery<WeddingFamilyOptionList>({
    queryKey: optionsKey(projectId, "family"),
    queryFn: ({ signal }) =>
      api.get(`${peoplePath(projectId, "family")}/options`, weddingFamilyOptionList, signal),
  });
}

/** What a change of the family also changes: the client's people and their sign-ins. */
function useKeepFamily(projectId: string) {
  const queryClient = useQueryClient();
  return {
    onSuccess: ({ items }: WeddingFamily): void => {
      keep(queryClient, projectId, "family", { items });
      void queryClient.invalidateQueries({ queryKey: ACCOUNTS_QUERY_KEY });
    },
    onError: readAgain(queryClient, projectId, "family"),
  };
}

/**
 * Ask someone to represent the family: one of the client's people, or someone new. `invitation` says
 * whether one went out, or that none was needed. A refusal names its field.
 *
 *   const add = useAddWeddingRepresentative(wedding.id);
 *   add.mutate({ kind: "contact", contactId, clientSide: "bride" });
 */
export function useAddWeddingRepresentative(projectId: string) {
  const api = useApiClient();
  return useMutation<WeddingFamilyInviteResponse, Error, WeddingRepresentativeAddInput>({
    mutationFn: (body) =>
      api.request(peoplePath(projectId, "family"), {
        method: "POST",
        body,
        schema: weddingFamilyInviteResponse,
      }),
    ...useKeepFamily(projectId),
  });
}

/** A new invitation for one who has not opened theirs; the earlier one stops working. */
export function useInviteRepresentativeAgain(projectId: string) {
  const api = useApiClient();
  return useMutation<WeddingFamilyInviteResponse, Error, string>({
    mutationFn: (userId) =>
      api.request(`${peoplePath(projectId, "family")}/${userId}/invite-again`, {
        method: "POST",
        schema: weddingFamilyInviteResponse,
      }),
    ...useKeepFamily(projectId),
  });
}

/** Take a representative off: the wedding is closed to them at once. */
export function useRemoveWeddingRepresentative(projectId: string) {
  const api = useApiClient();
  return useMutation<WeddingFamily, Error, string>({
    mutationFn: (userId) =>
      api.request(`${peoplePath(projectId, "family")}/${userId}`, {
        method: "DELETE",
        schema: weddingFamily,
      }),
    ...useKeepFamily(projectId),
  });
}
