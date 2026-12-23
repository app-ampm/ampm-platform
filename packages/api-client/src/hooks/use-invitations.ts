import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  invitationDetail,
  invitationList,
  recordRemoved,
  type InvitationCreateInput,
  type InvitationDetail,
  type InvitationList,
  type InvitationUpdateRequest,
  type RecordRemoved,
} from "@ampm/core";

import { useApiClient } from "../provider";
import {
  invitationKey,
  invitationPath,
  invitationsKey,
  invitationsPath,
  useAfterInvitationWrite,
  useReadInvitationsAgain,
  type InvitationOf,
} from "./invitation-keys";
import { whileChecking } from "./version-pictures";

/*
 * What a wedding's guests will be sent, as the team works on it (TW-41, D-338): what each is, how it goes out, and
 * where its versions have it. Every change answers with the whole invitation. The family's own view of them is in
 * `use-client-invitations.ts`; sending one comes with the guests (Phase 3).
 */

export type { InvitationOf } from "./invitation-keys";

interface ReadOptions {
  readonly enabled?: boolean;
}

/**
 * Every invitation of a wedding, those with the family first and those put away last.
 *
 *   const invitations = useInvitations(wedding.id).data?.items;
 */
export function useInvitations(projectId: string, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<InvitationList>({
    queryKey: invitationsKey(projectId),
    queryFn: ({ signal }) => api.get(invitationsPath(projectId), invitationList, signal),
    enabled,
  });
}

/** One invitation with every version of it, the newest first; read again by itself while a picture is being checked. */
export function useInvitation(of: InvitationOf, { enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<InvitationDetail>({
    queryKey: invitationKey(of),
    queryFn: ({ signal }) => api.get(invitationPath(of), invitationDetail, signal),
    enabled,
    refetchInterval: ({ state }) => whileChecking(state.data),
  });
}

/** Begin an invitation. The family sees nothing of it until a version is shared. */
export function useCreateInvitation(projectId: string) {
  const api = useApiClient();
  return useMutation<InvitationDetail, Error, InvitationCreateInput>({
    mutationFn: (body) =>
      api.request(invitationsPath(projectId), { method: "POST", body, schema: invitationDetail }),
    ...useAfterInvitationWrite(projectId),
  });
}

/** Change what it is called, what it is, how it goes out, or its design: only the fields sent. */
export function useUpdateInvitation(of: InvitationOf) {
  const api = useApiClient();
  return useMutation<InvitationDetail, Error, InvitationUpdateRequest>({
    mutationFn: (body) =>
      api.request(invitationPath(of), { method: "PATCH", body, schema: invitationDetail }),
    ...useAfterInvitationWrite(of.projectId),
  });
}

/** Take off an invitation the family was never shown, with its versions and pictures. */
export function useDeleteInvitation(of: InvitationOf) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const readAgain = useReadInvitationsAgain(of.projectId);
  return useMutation<RecordRemoved, Error, void>({
    mutationFn: () => api.request(invitationPath(of), { method: "DELETE", schema: recordRemoved }),
    // What was read of it goes first: it is not there to be read again.
    onSuccess: () => queryClient.removeQueries({ queryKey: invitationKey(of) }),
    onSettled: readAgain,
  });
}

/** Put an invitation away, which takes back what the family was deciding on, or bring it back. */
export function useMoveInvitation(of: InvitationOf) {
  const api = useApiClient();
  return useMutation<InvitationDetail, Error, "close" | "reopen">({
    mutationFn: (move) =>
      api.request(`${invitationPath(of)}/${move}`, { method: "POST", schema: invitationDetail }),
    ...useAfterInvitationWrite(of.projectId, { asksFamily: true }),
  });
}
