import type { InvitationDetail, WeddingProjectStaffView } from "@ampm/core";
import { can, canCloseInvitation, canReopenInvitation, type PolicyPrincipal } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

const INVITATIONS = "guests.invitations_versions";
/** Pictures: some may keep those of a wedding's designs and invitations and no others (permission-matrix §5.14). */
const PICTURES = "documents.media_assets";

/** What the person may do with one invitation as it stands. A version's own part of it is what a draft still allows. */
export interface InvitationRights {
  /** Change what it is called, what it is and how it goes out, and the words of a draft. */
  readonly canEdit: boolean;
  /** Start the next version; there is one in the making at a time. */
  readonly canStart: boolean;
  /** Show a draft to the family; never while the wedding is on hold, when they answer nothing. */
  readonly canShare: boolean;
  /** Take back what the family is deciding on. */
  readonly canTakeBack: boolean;
  /** Take a draft off, or an invitation the family never saw. */
  readonly canDelete: boolean;
  readonly canAddPictures: boolean;
  readonly canEditPictures: boolean;
  readonly canRemovePictures: boolean;
  readonly canPutAway: boolean;
  readonly canBringBack: boolean;
}

export interface InvitationPermissions {
  /** Whether the wedding has an Invitations tab for them. */
  readonly canOpen: boolean;
  readonly canAdd: boolean;
  readonly rightsOn: (invitation: Pick<InvitationDetail, "status">) => InvitationRights;
}

interface Asked {
  readonly principal: PolicyPrincipal | null;
  readonly projectId: string;
  /** Not finished. */
  readonly isOpen: boolean;
  /** Nor on hold. */
  readonly isUnderWay: boolean;
}

function rightsOf(asked: Asked, { status }: Pick<InvitationDetail, "status">): InvitationRights {
  const { principal, projectId, isOpen, isUnderWay } = asked;
  const isInUse = isOpen && status !== "closed";
  const may = (action: string): boolean =>
    isInUse && principal !== null && can(principal, `${INVITATIONS}.${action}`, { projectId });
  const mayOnPictures = (action: string): boolean =>
    isInUse &&
    principal !== null &&
    can(principal, `${PICTURES}.${action}`, { projectId, subjects: ["invitation"] });
  const place = { projectId, status };
  return {
    canEdit: may("update"),
    canStart: may("create"),
    canShare: isUnderWay && may("share"),
    canTakeBack: may("share"),
    canDelete: may("delete"),
    canAddPictures: mayOnPictures("create"),
    canEditPictures: mayOnPictures("update"),
    canRemovePictures: mayOnPictures("delete"),
    canPutAway: isOpen && principal !== null && canCloseInvitation(principal, place),
    canBringBack: isOpen && principal !== null && canReopenInvitation(principal, place),
  };
}

/**
 * What the person may do with the invitations of a wedding (permission-matrix §5.10, §5.14 and §7, D-338): the Creative
 * lead, its Project Manager and the Super Admin work on them and show them to the family; the guest team puts the words
 * of a draft right. Nothing changes on a finished wedding. The server decides.
 *
 *   const { canAdd, rightsOn } = useInvitationPermissions(wedding);
 *   const { canShare } = rightsOn(invitation);
 */
export function useInvitationPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): InvitationPermissions {
  const principal = useWeddingPrincipal()(wedding);
  const projectId = wedding.id;
  const isOpen = wedding.status !== "closed";
  const isUnderWay = isOpen && wedding.status !== "on_hold";
  const may = (action: string): boolean =>
    principal !== null && can(principal, `${INVITATIONS}.${action}`, { projectId });
  return {
    canOpen: may("read"),
    canAdd: isOpen && may("create"),
    rightsOn: (invitation) => rightsOf({ principal, projectId, isOpen, isUnderWay }, invitation),
  };
}
