import { useQueryClient } from "@tanstack/react-query";
import type { InvitationDetail } from "@ampm/core";

import { APPROVALS_QUERY_KEY } from "./approval-keys";
import { WEDDINGS_PATH, WEDDINGS_QUERY_KEY } from "./wedding-keys";

/* Where a wedding's invitations and their versions stand, and what is read again after a change (D-338). */

/** Everything read about one wedding's invitations hangs under this. */
export const invitationsKey = (projectId: string) =>
  [...WEDDINGS_QUERY_KEY, projectId, "invitations"] as const;
export const invitationsPath = (projectId: string): string =>
  `${WEDDINGS_PATH}/${projectId}/invitations`;

/** One invitation of one wedding. */
export interface InvitationOf {
  readonly projectId: string;
  readonly invitationId: string;
}

export const invitationKey = ({ projectId, invitationId }: InvitationOf) =>
  [...invitationsKey(projectId), invitationId] as const;
export const invitationPath = ({ projectId, invitationId }: InvitationOf): string =>
  `${invitationsPath(projectId)}/${invitationId}`;

/** One version of an invitation. */
export interface InvitationVersionOf extends InvitationOf {
  readonly versionId: string;
}

export const invitationVersionPath = ({ versionId, ...of }: InvitationVersionOf): string =>
  `${invitationPath(of)}/versions/${versionId}`;

/** After any write, a refused one too: an invitation shows on its own page and in the list. */
export function useReadInvitationsAgain(projectId: string): () => void {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: invitationsKey(projectId) });
}

/** What a write leaves behind it, whichever it was. */
interface AfterWrite {
  readonly onSuccess: (invitation: InvitationDetail) => void;
  readonly onSettled: () => void;
}

/**
 * After a write that answers with the whole invitation: its page shows it at once, and what else shows it is read
 * again; what the family is asked too, where the write can begin or end their question.
 *
 *   useMutation({ mutationFn, ...useAfterInvitationWrite(projectId, { asksFamily: true }) });
 */
export function useAfterInvitationWrite(
  projectId: string,
  { asksFamily = false }: { readonly asksFamily?: boolean } = {},
): AfterWrite {
  const queryClient = useQueryClient();
  const readAgain = useReadInvitationsAgain(projectId);
  return {
    onSuccess: (invitation) =>
      void queryClient.setQueryData(
        invitationKey({ projectId, invitationId: invitation.id }),
        invitation,
      ),
    onSettled: () => {
      readAgain();
      if (asksFamily) void queryClient.invalidateQueries({ queryKey: APPROVALS_QUERY_KEY });
    },
  };
}
