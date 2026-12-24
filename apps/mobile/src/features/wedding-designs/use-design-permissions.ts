import type { DesignDetail, WeddingProjectStaffView } from "@ampm/core";
import { can, canBringDesignBack, canPutDesignAway, type PolicyPrincipal } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

const DESIGNS = "creative.design_items_versions";
/** What the team says among itself, about a design among other things. */
const NOTES = "creative.comments_internal";
/** What the family and AMPM say to each other about a design. */
const TALK = "creative.comments_client_visible_replies";
/** Pictures: some may keep those of a wedding's designs and no others (permission-matrix §5.14). */
const PICTURES = "documents.media_assets";

/** What the person may do with one design as it stands. A version's own part of it is what a draft still allows. */
export interface DesignRights {
  /** Change what it is called, what it is for, its brief and whose it is, and the words of a draft. */
  readonly canEdit: boolean;
  /** Start the next version; there is one in the making at a time. */
  readonly canStart: boolean;
  /** Show a draft to the family; never while the wedding is on hold, when they answer nothing. */
  readonly canShare: boolean;
  /** Take back what the family is deciding on. */
  readonly canTakeBack: boolean;
  /** Take a draft off, or a design the family never saw. */
  readonly canDelete: boolean;
  readonly canAddPictures: boolean;
  readonly canEditPictures: boolean;
  readonly canRemovePictures: boolean;
  readonly canPutAway: boolean;
  readonly canBringBack: boolean;
  readonly canReadNotes: boolean;
  readonly canWriteNotes: boolean;
  /** Read what the family says about it. */
  readonly canReadTalk: boolean;
  /** Write to the family about it. */
  readonly canTalk: boolean;
}

export interface DesignPermissions {
  /** Whether the wedding has a Designs tab for them. */
  readonly canOpen: boolean;
  readonly canAdd: boolean;
  readonly rightsOn: (design: Pick<DesignDetail, "status">) => DesignRights;
}

interface Asked {
  readonly principal: PolicyPrincipal | null;
  readonly projectId: string;
  /** Not finished. */
  readonly isOpen: boolean;
  /** Nor on hold. */
  readonly isUnderWay: boolean;
}

function rightsOf(asked: Asked, { status }: Pick<DesignDetail, "status">): DesignRights {
  const { principal, projectId, isOpen, isUnderWay } = asked;
  const may = (key: string): boolean => principal !== null && can(principal, key, { projectId });
  const mayOn = (row: string, action: string): boolean =>
    principal !== null && can(principal, `${row}.${action}`, { projectId, subjects: ["design"] });
  const isInUse = isOpen && status !== "archived";
  const place = { projectId, status };
  return {
    canEdit: isInUse && may(`${DESIGNS}.update`),
    canStart: isInUse && may(`${DESIGNS}.create`),
    canShare: isInUse && isUnderWay && may(`${DESIGNS}.share`),
    canTakeBack: isInUse && may(`${DESIGNS}.share`),
    canDelete: isInUse && may(`${DESIGNS}.delete`),
    canAddPictures: isInUse && mayOn(PICTURES, "create"),
    canEditPictures: isInUse && mayOn(PICTURES, "update"),
    canRemovePictures: isInUse && mayOn(PICTURES, "delete"),
    canPutAway: isOpen && principal !== null && canPutDesignAway(principal, place),
    canBringBack: isOpen && principal !== null && canBringDesignBack(principal, place),
    canReadNotes: may(`${NOTES}.read`),
    canWriteNotes: isOpen && may(`${NOTES}.create`),
    canReadTalk: mayOn(TALK, "read"),
    canTalk: isInUse && mayOn(TALK, "create"),
  };
}

/**
 * What the person may do with the designs of a wedding (permission-matrix §5.9, §5.14 and §7, D-336): the Creative
 * lead, its Project Manager and the Super Admin work on them and show them to the family; the Vendor Coordinator, the
 * guest team and Hospitality read them, but not what the family says about them (D-337). Nothing changes on a finished wedding. The server decides.
 *
 *   const { canAdd, rightsOn } = useDesignPermissions(wedding);
 *   const { canShare } = rightsOn(design);
 */
export function useDesignPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): DesignPermissions {
  const principal = useWeddingPrincipal()(wedding);
  const projectId = wedding.id;
  const isOpen = wedding.status !== "closed";
  const asked: Asked = {
    principal,
    projectId,
    isOpen,
    isUnderWay: isOpen && wedding.status !== "on_hold",
  };
  const may = (key: string): boolean => principal !== null && can(principal, key, { projectId });
  return {
    canOpen: may(`${DESIGNS}.read`),
    canAdd: isOpen && may(`${DESIGNS}.create`),
    rightsOn: (design) => rightsOf(asked, design),
  };
}
