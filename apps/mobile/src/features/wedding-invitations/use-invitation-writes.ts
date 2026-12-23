import {
  useAddInvitationPicture,
  useDeleteInvitation,
  useDeleteInvitationPicture,
  useDeleteInvitationVersion,
  useMoveInvitation,
  useUpdateInvitationPicture,
  useWithdrawInvitationVersion,
  type InvitationVersionOf,
} from "@ampm/api-client";

import type { PictureWrites, SheetWrite } from "@/features/shown-versions/picture-writes";
import type { VersionMove } from "@/features/shown-versions/version-moves";

/** How the pictures of an invitation's draft are written, for the sheets every kind of version shares. */
export const useInvitationPictureWrites = (of: InvitationVersionOf): PictureWrites => ({
  add: useAddInvitationPicture(of),
  change: useUpdateInvitationPicture(of),
  remove: useDeleteInvitationPicture(of),
});

/** Each move's own route, for the sheet that asks before one. */
export function useInvitationMoves(
  of: InvitationVersionOf,
): Readonly<Record<VersionMove, SheetWrite<unknown, void>>> {
  const place = useMoveInvitation(of);
  return {
    "take-back": useWithdrawInvitationVersion(of),
    "delete-version": useDeleteInvitationVersion(of),
    "put-away": {
      mutateAsync: () => place.mutateAsync("close"),
      isPending: place.isPending,
    },
    delete: useDeleteInvitation(of),
  };
}
