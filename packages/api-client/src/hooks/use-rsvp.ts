import { useCallback } from "react";
import {
  queryOptions,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import {
  acknowledged,
  rsvpFindAnswer,
  rsvpFound,
  rsvpHousehold,
  rsvpOpenAnswer,
  type Acknowledged,
  type RsvpFindAnswer,
  type RsvpFindRequestInput,
  type RsvpFound,
  type RsvpNotUsRequestInput,
  type RsvpOpenAnswer,
  type RsvpOpenRequest,
} from "@ampm/core";
import type { ZodType } from "zod";

import type { ApiClient } from "../client";
import { useApiClient } from "../provider";

/*
 * A guest's page (`/rsvp`, D-364), which the website calls. Until a household is found every call is anonymous: the
 * link's secret travels in the POST body, and no token the client holds goes with it. After that the page passes the
 * guest's own session (`rvs_…`) with each call, sent as the Bearer. Nothing is stored here: the page keeps the link
 * and the session in the tab.
 */

/** Every query and call of a guest's page starts with this key: what a session that ends forgets at once. */
export const RSVP_QUERY_FAMILY = ["rsvp"] as const;

/** The household whose page is open. */
export const RSVP_HOUSEHOLD_QUERY_KEY = [...RSVP_QUERY_FAMILY, "household"] as const;

const callKey = (call: string) => [...RSVP_QUERY_FAMILY, "call", call] as const;

/**
 * Forgets the household and every call with what it sent (a name, a number, the link's secret), so nothing of one
 * household is there for the next person on the tab.
 *
 * @example
 * forgetRsvp(queryClient);
 */
export function forgetRsvp(queryClient: QueryClient): void {
  queryClient.removeQueries({ queryKey: RSVP_QUERY_FAMILY });
  const calls = queryClient.getMutationCache();
  for (const call of calls.findAll({ mutationKey: RSVP_QUERY_FAMILY })) calls.remove(call);
}

/** {@link forgetRsvp} for the page's own client, as a stable callback. */
export function useForgetRsvp(): () => void {
  const queryClient = useQueryClient();
  return useCallback(() => forgetRsvp(queryClient), [queryClient]);
}

/** "That's not us", from the session that waited for the yes. */
export interface RsvpNotUsCall {
  readonly sessionToken: string;
  readonly body: RsvpNotUsRequestInput;
}

/**
 * The page's routes as plain calls on a client, for the hooks below and for a test.
 *
 * @example
 * const answer = await rsvpCalls(api).open({ token });
 */
export function rsvpCalls(api: ApiClient) {
  // Anonymous: whoever holds the link is nobody yet, and a token the client holds must not go along.
  const post = <T>(path: string, body: unknown, schema: ZodType<T>): Promise<T> =>
    api.request(path, { method: "POST", body, schema, anonymous: true });
  return {
    open: (body: RsvpOpenRequest) => post("/rsvp/open", body, rsvpOpenAnswer),
    start: (body: RsvpOpenRequest) => post("/rsvp/start", body, rsvpFound),
    find: (body: RsvpFindRequestInput) => post("/rsvp/find", body, rsvpFindAnswer),
    newLink: (body: RsvpFindRequestInput) => post("/rsvp/new-link", body, rsvpFindAnswer),
    confirm: (accessToken: string) =>
      api.request("/rsvp/confirm", { method: "POST", schema: acknowledged, accessToken }),
    notUs: ({ sessionToken: accessToken, body }: RsvpNotUsCall) =>
      api.request("/rsvp/not-us", { method: "POST", body, schema: rsvpFindAnswer, accessToken }),
    household: (accessToken: string, signal?: AbortSignal) =>
      api.request("/rsvp/household", { schema: rsvpHousehold, accessToken, signal }),
  };
}

/**
 * Opens a link: where it stands, and for one that opens whose wedding it is. It never says whose household.
 *
 *   const answer = await useOpenInvitation().mutateAsync({ token });
 */
export function useOpenInvitation() {
  const api = useApiClient();
  return useMutation<RsvpOpenAnswer, Error, RsvpOpenRequest>({
    mutationKey: callKey("open"),
    mutationFn: (body) => rsvpCalls(api).open(body),
  });
}

/**
 * The household of its own link, and a session that waits for "Yes, that's us".
 *
 *   start.mutate({ token }, { onSuccess: keepSession });
 */
export function useStartRsvp() {
  const api = useApiClient();
  return useMutation<RsvpFound, Error, RsvpOpenRequest>({
    mutationKey: callKey("start"),
    mutationFn: (body) => rsvpCalls(api).start(body),
  });
}

/**
 * Who somebody is, on a link that many hold: found, or held for the RSVP team.
 *
 *   find.mutate({ token, name, phone, botToken });
 */
export function useFindInvitation() {
  const api = useApiClient();
  return useMutation<RsvpFindAnswer, Error, RsvpFindRequestInput>({
    mutationKey: callKey("find"),
    mutationFn: (body) => rsvpCalls(api).find(body),
  });
}

/** Asks the RSVP team for another link, from one that no longer opens (GR-08). */
export function useAskForNewLink() {
  const api = useApiClient();
  return useMutation<RsvpFindAnswer, Error, RsvpFindRequestInput>({
    mutationKey: callKey("new-link"),
    mutationFn: (body) => rsvpCalls(api).newLink(body),
  });
}

/** "Yes, that's us": the session may read the household from now on. Its variable is the session's token. */
export function useConfirmHousehold() {
  const api = useApiClient();
  return useMutation<Acknowledged, Error, string>({
    mutationKey: callKey("confirm"),
    mutationFn: (sessionToken) => rsvpCalls(api).confirm(sessionToken),
  });
}

/** "That's not us", with who they are instead; it ends the session. */
export function useNotOurHousehold() {
  const api = useApiClient();
  return useMutation<RsvpFindAnswer, Error, RsvpNotUsCall>({
    mutationKey: callKey("not-us"),
    mutationFn: (variables) => rsvpCalls(api).notUs(variables),
  });
}

/** The household's query, for the hook and for a test; it waits while there is no session that said yes. */
export function rsvpHouseholdQueryOptions(api: ApiClient, sessionToken: string | null) {
  return queryOptions({
    queryKey: RSVP_HOUSEHOLD_QUERY_KEY,
    queryFn:
      sessionToken === null
        ? skipToken
        : ({ signal }) => rsvpCalls(api).household(sessionToken, signal),
    enabled: sessionToken !== null,
  });
}

/**
 * The household, its people and what they are asked to, read again when the tab is shown again.
 *
 *   const { data, error } = useRsvpHousehold(session.isConfirmed ? session.token : null);
 */
export function useRsvpHousehold(sessionToken: string | null) {
  return useQuery(rsvpHouseholdQueryOptions(useApiClient(), sessionToken));
}
