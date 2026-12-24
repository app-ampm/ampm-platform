import { useMutation } from "@tanstack/react-query";
import {
  invitationDetail,
  type InvitationDetail,
  type InvitationVersionCreateInput,
  type InvitationVersionUpdateRequest,
  type VersionShareRequest,
} from "@ampm/core";

import { useApiClient } from "../provider";
import {
  invitationPath,
  invitationVersionPath,
  useAfterInvitationWrite,
  useReadInvitationsAgain,
  type InvitationOf,
  type InvitationVersionOf,
} from "./invitation-keys";
import {
  useAddVersionPicture,
  useDeleteVersionPicture,
  useUpdateVersionPicture,
  type PicturesOf,
} from "./version-pictures";

/*
 * The versions of an invitation, with their words and pictures (AC-09.7, D-338): one in the making at a time, which only
 * the team sees; once the family is shown it, it stays as it is. Every change answers with the whole invitation.
 */

export type { InvitationVersionOf } from "./invitation-keys";

/** Start the next version, with pictures to begin with or none. */
export function useStartInvitationVersion(of: InvitationOf) {
  const api = useApiClient();
  return useMutation<InvitationDetail, Error, InvitationVersionCreateInput>({
    mutationFn: (body) =>
      api.request(`${invitationPath(of)}/versions`, {
        method: "POST",
        body,
        schema: invitationDetail,
      }),
    ...useAfterInvitationWrite(of.projectId),
  });
}

/** Change the words of a draft. */
export function useUpdateInvitationVersion(of: InvitationVersionOf) {
  const api = useApiClient();
  return useMutation<InvitationDetail, Error, InvitationVersionUpdateRequest>({
    mutationFn: (body) =>
      api.request(invitationVersionPath(of), { method: "PATCH", body, schema: invitationDetail }),
    ...useAfterInvitationWrite(of.projectId),
  });
}

/** Take off a draft with its pictures; the next version takes its number. */
export function useDeleteInvitationVersion(of: InvitationVersionOf) {
  const api = useApiClient();
  return useMutation<InvitationDetail, Error, void>({
    mutationFn: () =>
      api.request(invitationVersionPath(of), { method: "DELETE", schema: invitationDetail }),
    ...useAfterInvitationWrite(of.projectId),
  });
}

/** Show a draft to the family and ask for their answer. */
export function useShareInvitationVersion(of: InvitationVersionOf) {
  const api = useApiClient();
  return useMutation<InvitationDetail, Error, VersionShareRequest>({
    mutationFn: (body) =>
      api.request(`${invitationVersionPath(of)}/share`, {
        method: "POST",
        body,
        schema: invitationDetail,
      }),
    ...useAfterInvitationWrite(of.projectId, { asksFamily: true }),
  });
}

/** Take back a version the family hasn't answered. */
export function useWithdrawInvitationVersion(of: InvitationVersionOf) {
  const api = useApiClient();
  return useMutation<InvitationDetail, Error, void>({
    mutationFn: () =>
      api.request(`${invitationVersionPath(of)}/withdraw`, {
        method: "POST",
        schema: invitationDetail,
      }),
    ...useAfterInvitationWrite(of.projectId, { asksFamily: true }),
  });
}

function usePicturesOf(of: InvitationVersionOf): PicturesOf {
  const readAgain = useReadInvitationsAgain(of.projectId);
  return { path: `${invitationVersionPath(of)}/pictures`, readAgain };
}

/** Add a picture to a draft: it is written down, then its bytes are sent and checked. */
export const useAddInvitationPicture = (of: InvitationVersionOf) =>
  useAddVersionPicture(usePicturesOf(of));

/** Change its caption, or whether AMPM may use it. */
export const useUpdateInvitationPicture = (of: InvitationVersionOf) =>
  useUpdateVersionPicture(usePicturesOf(of));

/** Take one off the draft. */
export const useDeleteInvitationPicture = (of: InvitationVersionOf) =>
  useDeleteVersionPicture(usePicturesOf(of));
