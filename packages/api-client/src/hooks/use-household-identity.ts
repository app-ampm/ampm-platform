import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  householdIdentity,
  identityDocumentStarted,
  openedIdentityDocument,
  type HouseholdIdentity,
  type IdentityDocumentRequest,
  type IdentityDocumentStarted,
  type IdentityOpenRequest,
  type MeResponse,
  type OpenedIdentityDocument,
} from "@ampm/core";
import { identityGrants, identityWay } from "@ampm/policy";

import { useApiClient } from "../provider";
import { staffPolicyPrincipal } from "../staff-access";
import { householdsKey, householdsPath, weddingGuestsPath } from "./guest-keys";
import { useMe } from "./use-me";
import { WEDDINGS_PATH } from "./wedding-keys";

/*
 * What proves who the guests of a wedding are, for the few of the team who open them (AC-10.9, P-5, D-392): the list says
 * only that one is there, and each opening is written down.
 */

export interface IdentityAccess {
  /** Opens one of this wedding's, at least while its guest is checking in. */
  readonly canOpen: boolean;
  /** Opens every one of them on any day, so what is not listed was never sent. */
  readonly opensAll: boolean;
}

/**
 * Whether somebody opens the identity documents of one wedding, by the rule the API decides with.
 *
 * @example
 * identityAccessOf(me, wedding.id).canOpen; // whether the household page asks for them
 */
export function identityAccessOf(me: MeResponse | undefined, projectId: string): IdentityAccess {
  const staff = me ? staffPolicyPrincipal(me) : null;
  if (!me || !staff) return { canOpen: false, opensAll: false };
  const given = me.memberships.filter(({ canReadIdentity }) => canReadIdentity);
  const principal = {
    ...staff,
    projectIds: me.memberships.map((membership) => membership.projectId),
    explicitGrants: identityGrants(given.map((membership) => membership.projectId)),
  };
  const opens = (isCheckingIn: boolean): boolean =>
    identityWay(principal, { projectId, isCheckingIn }) !== null;
  return { canOpen: opens(true), opensAll: opens(false) };
}

/** `identityAccessOf` for whoever is signed in; nothing before `/me` answers. */
export function useIdentityAccess(projectId: string): IdentityAccess {
  const me = useMe().data;
  return useMemo(() => identityAccessOf(me, projectId), [me, projectId]);
}

const identityKey = (projectId: string, householdId: string) =>
  [...householdsKey(projectId), householdId, "identity-documents"] as const;

const documentPath = (projectId: string, documentId: string): string =>
  `${WEDDINGS_PATH}/${projectId}/identity-documents/${documentId}`;

/** Whose of a household AMPM holds, as far as the reader may open them today. */
export function useHouseholdIdentity(projectId: string, householdId: string) {
  const api = useApiClient();
  return useQuery<HouseholdIdentity>({
    queryKey: identityKey(projectId, householdId),
    queryFn: ({ signal }) =>
      api.get(
        `${householdsPath(projectId)}/${householdId}/identity-documents`,
        householdIdentity,
        signal,
      ),
  });
}

export interface HandedIdentity {
  readonly guestId: string;
  readonly document: IdentityDocumentRequest;
  readonly file: BodyInit;
}

/**
 * Keep one that a guest handed the team: what it is, then its picture. Nothing of it stays in the app.
 *
 *   const add = useAddIdentity(household.projectId, household.id);
 *   add.mutate({ guestId, document, file: picked.file });
 */
export function useAddIdentity(projectId: string, householdId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<IdentityDocumentStarted, Error, HandedIdentity>({
    mutationFn: async ({ guestId, document, file }) => {
      const { id } = await api.request(
        `${weddingGuestsPath(projectId)}/${guestId}/identity-documents`,
        { method: "POST", body: document, schema: identityDocumentStarted },
      );
      return api.upload(`${documentPath(projectId, id)}/file`, {
        ...{ body: file, contentType: "application/octet-stream" },
        schema: identityDocumentStarted,
      });
    },
    onSettled: () =>
      void queryClient.invalidateQueries({ queryKey: identityKey(projectId, householdId) }),
    gcTime: 0,
  });
}

export interface IdentityOpening extends IdentityOpenRequest {
  readonly documentId: string;
}

/**
 * Open one: an event of its own each time, which every Super Admin hears of. Its link works once, so what comes back is
 * shown and then forgotten.
 *
 *   const open = useOpenIdentity(household.projectId, household.id);
 *   open.mutate({ documentId, reason: null });
 */
export function useOpenIdentity(projectId: string, householdId: string) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<OpenedIdentityDocument, Error, IdentityOpening>({
    mutationFn: async ({ documentId, reason }) => {
      const path = `${documentPath(projectId, documentId)}/open`;
      const body = { reason };
      const opened = await api.request(path, {
        method: "POST",
        body,
        schema: openedIdentityDocument,
      });
      const url = api.mediaUrl(opened.link.url) ?? opened.link.url;
      return { ...opened, link: { ...opened.link, url } };
    },
    // One that can't be opened any more leaves the list.
    onError: () =>
      void queryClient.invalidateQueries({ queryKey: identityKey(projectId, householdId) }),
    gcTime: 0,
  });
}
