import { useQuery } from "@tanstack/react-query";
import {
  clientInvitationDetail,
  clientInvitationList,
  type ClientInvitationDetail,
  type ClientInvitationList,
} from "@ampm/core";

import { useApiClient } from "../provider";
import type { InvitationOf } from "./invitation-keys";
import { CLIENT_WEDDINGS_QUERY_KEY } from "./use-client-weddings";
import { useWeddingOf, type WeddingOf } from "./use-wedding-of";

/*
 * What a family's guests will be sent, as the family reads it (CP-30, D-338): the versions they were shown and what they
 * said of each. Their answer goes to the approval that comes with an invitation (`useDecideApproval`), which reads these
 * again, and sends nothing to anybody (AC-09.7).
 */

/** Everything a family reads of one wedding's invitations hangs under this, and this under their weddings. */
export const clientInvitationsKey = (projectId: string) =>
  [...CLIENT_WEDDINGS_QUERY_KEY, projectId, "invitations"] as const;
export const clientInvitationKey = ({ projectId, invitationId }: InvitationOf) =>
  [...clientInvitationsKey(projectId), invitationId] as const;

const invitationsPath = (projectId: string) => `/projects/weddings/${projectId}/invitations`;

/** One read for the list and for a page that looks for its wedding. */
function useInvitationsQuery() {
  const api = useApiClient();
  return (projectId: string) => ({
    queryKey: clientInvitationsKey(projectId),
    queryFn: ({ signal }: { readonly signal: AbortSignal }): Promise<ClientInvitationList> =>
      api.get(invitationsPath(projectId), clientInvitationList, signal),
  });
}

/**
 * Every invitation the family was shown for a wedding, those that wait for them first.
 *
 *   const invitations = useClientInvitations(wedding.id).data?.items;
 */
export function useClientInvitations(projectId: string) {
  const queryOf = useInvitationsQuery();
  return useQuery<ClientInvitationList>({ ...queryOf(projectId), enabled: projectId !== "" });
}

/**
 * Which of the family's weddings an invitation is for: a message about one names the invitation alone.
 *
 *   const { projectId } = useWeddingOfInvitation(invitationId, weddings.map(({ id }) => id));
 */
export const useWeddingOfInvitation = (
  invitationId: string,
  projectIds: readonly string[],
): WeddingOf => useWeddingOf(invitationId, projectIds, useInvitationsQuery());

/** One invitation with every version they were shown, the newest first, and what they are asked about it. */
export function useClientInvitation(of: InvitationOf) {
  const api = useApiClient();
  const { projectId, invitationId } = of;
  return useQuery<ClientInvitationDetail>({
    queryKey: clientInvitationKey(of),
    queryFn: ({ signal }) =>
      api.get(`${invitationsPath(projectId)}/${invitationId}`, clientInvitationDetail, signal),
    enabled: projectId !== "",
  });
}
