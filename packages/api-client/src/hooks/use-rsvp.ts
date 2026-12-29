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
  documentLinkView,
  identityDocumentStarted,
  rsvpCodeSent,
  rsvpFound,
  rsvpHeld,
  rsvpHousehold,
  rsvpOpenAnswer,
  type Acknowledged,
  type DocumentLinkView,
  type RsvpAskRequest,
  type RsvpCodeRequest,
  type RsvpCodeSent,
  type RsvpFileRequest,
  type RsvpFindRequestInput,
  type RsvpFound,
  type RsvpHeld,
  type RsvpHousehold,
  type RsvpIdentityRequestInput,
  type RsvpNoCodeRequest,
  type RsvpNotUsRequestInput,
  type RsvpOpenAnswer,
  type RsvpOpenRequest,
  type RsvpReplyRequestInput,
  type RsvpTravelRequestInput,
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

/** A call of the guest's own session, once they said the household is theirs. */
export interface RsvpCall<Body> {
  readonly sessionToken: string;
  readonly body: Body;
}

/** One grown-up's identity document: what it is, and its picture. */
export interface RsvpIdentityCall extends RsvpCall<RsvpIdentityRequestInput> {
  readonly file: Blob;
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
    find: (body: RsvpFindRequestInput) => post("/rsvp/find", body, rsvpCodeSent),
    enter: (body: RsvpCodeRequest) => post("/rsvp/code", body, rsvpFound),
    noCode: (body: RsvpNoCodeRequest) => post("/rsvp/no-code", body, rsvpHeld),
    newLink: (body: RsvpFindRequestInput) => post("/rsvp/new-link", body, rsvpHeld),
    confirm: (accessToken: string) =>
      api.request("/rsvp/confirm", { method: "POST", schema: acknowledged, accessToken }),
    notUs: ({ sessionToken: accessToken, body }: RsvpCall<RsvpNotUsRequestInput>) =>
      api.request("/rsvp/not-us", { method: "POST", body, schema: rsvpHeld, accessToken }),
    reply: ({ sessionToken: accessToken, body }: RsvpCall<RsvpReplyRequestInput>) =>
      api.request("/rsvp/reply", { method: "POST", body, schema: rsvpHousehold, accessToken }),
    travel: ({ sessionToken: accessToken, body }: RsvpCall<RsvpTravelRequestInput>) =>
      api.request("/rsvp/travel", { method: "POST", body, schema: rsvpHousehold, accessToken }),
    identity: async ({ sessionToken: accessToken, body, file }: RsvpIdentityCall) => {
      const start = { method: "POST", body, schema: identityDocumentStarted, accessToken } as const;
      const { id } = await api.request("/rsvp/identity", start);
      const contentType = "application/octet-stream";
      const picture = { body: file, contentType, schema: rsvpHousehold, accessToken };
      return api.upload(`/rsvp/identity/${id}/file`, picture);
    },
    ask: ({ sessionToken: accessToken, body }: RsvpCall<RsvpAskRequest>) =>
      api.request("/rsvp/ask", { method: "POST", body, schema: acknowledged, accessToken }),
    file: ({ sessionToken: accessToken, body }: RsvpCall<RsvpFileRequest>) =>
      api.request("/rsvp/files", { method: "POST", body, schema: documentLinkView, accessToken }),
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
 * Who somebody is, on a link that many hold. A code goes to them if they are on the list; the answer is the same if not.
 *
 *   find.mutate({ token, name, phone, botToken }, { onSuccess: askForCode });
 */
export function useFindInvitation() {
  const api = useApiClient();
  return useMutation<RsvpCodeSent, Error, RsvpFindRequestInput>({
    mutationKey: callKey("find"),
    mutationFn: (body) => rsvpCalls(api).find(body),
  });
}

/**
 * The code they were sent, which opens their household and a session that waits for "Yes, that's us".
 *
 *   enter.mutate({ token, ticket, code }, { onSuccess: keepSession });
 */
export function useEnterRsvpCode() {
  const api = useApiClient();
  return useMutation<RsvpFound, Error, RsvpCodeRequest>({
    mutationKey: callKey("code"),
    mutationFn: (body) => rsvpCalls(api).enter(body),
  });
}

/** No code came: the RSVP team confirms the invitation instead. */
export function useRsvpWithoutCode() {
  const api = useApiClient();
  return useMutation<RsvpHeld, Error, RsvpNoCodeRequest>({
    mutationKey: callKey("no-code"),
    mutationFn: (body) => rsvpCalls(api).noCode(body),
  });
}

/** Asks the RSVP team for another link, from one that no longer opens (GR-08). */
export function useAskForNewLink() {
  const api = useApiClient();
  return useMutation<RsvpHeld, Error, RsvpFindRequestInput>({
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
  return useMutation<RsvpHeld, Error, RsvpCall<RsvpNotUsRequestInput>>({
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

/**
 * Sends the household's reply, once (GR-06). It answers with the household as it stands from then on, which every page
 * reads at once.
 *
 *   send.mutate({ sessionToken, body: { sendId, noticeVersion, guests } }, { onSuccess: showThanks });
 */
export function useSendRsvpReply() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<RsvpHousehold, Error, RsvpCall<RsvpReplyRequestInput>>({
    mutationKey: callKey("reply"),
    mutationFn: (call) => rsvpCalls(api).reply(call),
    onSuccess: (household) => {
      queryClient.setQueryData(RSVP_HOUSEHOLD_QUERY_KEY, household);
    },
  });
}

/**
 * How a household travels, or whether it needs a room, said after its reply (GR-05): once for each part.
 *
 *   tell.mutate({ sessionToken, body: { arrival } }, { onSuccess: showThanks });
 */
export function useTellRsvpTravel() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<RsvpHousehold, Error, RsvpCall<RsvpTravelRequestInput>>({
    mutationKey: callKey("travel"),
    mutationFn: (call) => rsvpCalls(api).travel(call),
    onSuccess: (household) => {
      queryClient.setQueryData(RSVP_HOUSEHOLD_QUERY_KEY, household);
    },
  });
}

/**
 * Sends one grown-up's identity document (AC-10.9): what it is, then its picture. Sent again after a bad line it is the
 * same one. The call is forgotten as soon as the page lets go of it.
 *
 *   send.mutate({ sessionToken, body: { guestId, noticeVersion, document }, file });
 */
export function useSendRsvpIdentity() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<RsvpHousehold, Error, RsvpIdentityCall>({
    mutationKey: callKey("identity"),
    mutationFn: (call) => rsvpCalls(api).identity(call),
    onSuccess: (household) => {
      queryClient.setQueryData(RSVP_HOUSEHOLD_QUERY_KEY, household);
    },
    gcTime: 0,
  });
}

/** Writes to the RSVP team (GR-09): a correction once the reply is sent, a question before. */
export function useAskRsvpTeam() {
  const api = useApiClient();
  return useMutation<Acknowledged, Error, RsvpCall<RsvpAskRequest>>({
    mutationKey: callKey("ask"),
    mutationFn: (call) => rsvpCalls(api).ask(call),
  });
}

/**
 * The days the household comes to, as a file: an address that opens it for 15 minutes, whole and ready to go to.
 *
 *   file.mutate({ sessionToken, body: { as: "calendar" } }, { onSuccess: (url) => window.location.assign(url) });
 */
export function useRsvpFile() {
  const api = useApiClient();
  return useMutation<string, Error, RsvpCall<RsvpFileRequest>>({
    mutationKey: callKey("file"),
    mutationFn: async (call) => {
      const { url }: DocumentLinkView = await rsvpCalls(api).file(call);
      return api.mediaUrl(url) ?? url;
    },
  });
}
