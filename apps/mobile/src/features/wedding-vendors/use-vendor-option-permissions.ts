import {
  isVendorGoingAhead,
  type VendorDecision,
  type VendorOptionItem,
  type WeddingProjectStaffView,
} from "@ampm/core";
import {
  can,
  canDecideVendor,
  canTransition,
  vendorDecisionsFrom,
  type PolicyPrincipal,
} from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

import { isGone } from "./vendor-options.format";

const OPTIONS = "vendors.vendor_assignments_client_decisions";
/** What the family and AMPM say about a vendor: the Vendor Coordinator, the Project Manager and the Super Admin (D-333). */
const TALK = "creative.comments_client_visible_replies";

/** What the person may do with one vendor of the wedding as it stands. */
export interface VendorOptionRights {
  /** Write the team's own note on it. */
  readonly canEdit: boolean;
  /** Change what they would do, which the family's yes settles. */
  readonly canEditWork: boolean;
  /** Change what it is for, until the family has seen it. */
  readonly canEditFunction: boolean;
  readonly canSend: boolean;
  readonly canTakeOff: boolean;
  /** They could take it off, were it not for the contract that is signed with it. */
  readonly mustEndContract: boolean;
  /** The answers of the family's they may write down now. */
  readonly decisions: readonly VendorDecision[];
  /** Read who to ring there. */
  readonly canRing: boolean;
  /** Decide whether the family sees whom to ring, once it chose the vendor. */
  readonly canShareContact: boolean;
  /** Read what the team thinks of them. */
  readonly canReadOpinion: boolean;
  /** Read what the family and AMPM say about them, from the day they are sent. */
  readonly canReadTalk: boolean;
  readonly canWriteToFamily: boolean;
}

/** Whether they read, or write, what a wedding's family and AMPM say about its vendors. */
const mayTalk = (
  principal: PolicyPrincipal | null,
  projectId: string,
  action: "read" | "create",
): boolean =>
  principal !== null &&
  can(principal, `${TALK}.${action}`, { projectId, subjects: ["vendor_proposal"] });

export interface VendorOptionPermissions {
  /** Whether the wedding has a Vendors tab for them. */
  readonly canOpen: boolean;
  readonly canOffer: boolean;
  /** Tell the family what they have still to choose. */
  readonly canRemind: boolean;
  readonly rightsOn: (option: VendorOptionItem) => VendorOptionRights;
}

/** Who asks about which wedding, and whether it still changes. */
interface Asked {
  readonly principal: PolicyPrincipal | null;
  readonly projectId: string;
  /** Not finished. */
  readonly isOpen: boolean;
  /** Nor on hold: the family hears and answers. */
  readonly isUnderWay: boolean;
}

const holds = ({ principal, projectId }: Asked, key: string): boolean =>
  principal !== null && can(principal, key, { projectId });

type Moves = Pick<VendorOptionRights, "canTakeOff" | "mustEndContract" | "decisions">;

/** Where they may move the vendor: a signed contract keeps it on the wedding until the contract is ended. */
function movesOn(asked: Asked, { status, presentedAt }: VendorOptionItem): Moves {
  const { principal, projectId, isOpen, isUnderWay } = asked;
  const isSigned = status === "contracted" || status === "delivering";
  const mayCancel =
    isOpen &&
    principal !== null &&
    canTransition(principal, "vendor_assignment", status, "cancelled", { projectId }) !== null;
  const mayWrite = (decision: VendorDecision): boolean =>
    principal !== null && canDecideVendor(principal, { projectId, status }, decision);
  return {
    canTakeOff: mayCancel && !isSigned,
    mustEndContract: mayCancel && isSigned,
    decisions:
      isUnderWay && presentedAt !== null ? vendorDecisionsFrom(status).filter(mayWrite) : [],
  };
}

type OnContact = Pick<VendorOptionRights, "canRing" | "canShareContact" | "canReadOpinion">;

/** What they read of the vendor itself, and whether they decide that the family may ring it. */
function contactOn(asked: Asked, option: VendorOptionItem): OnContact {
  const isChosen = isVendorGoingAhead(option.status) || option.status === "completed";
  return {
    canRing: !isGone(option) && holds(asked, "vendors.vendor_contacts.read"),
    canShareContact: asked.isOpen && isChosen && holds(asked, "vendors.vendor_contacts.update"),
    canReadOpinion: !isGone(option) && holds(asked, "vendors.vendor_internal_rating_notes.read"),
  };
}

function rightsOf(asked: Asked, option: VendorOptionItem): VendorOptionRights {
  const { principal, projectId, isOpen, isUnderWay } = asked;
  const { status, presentedAt } = option;
  const isSent = presentedAt !== null;
  const canEdit = isOpen && holds(asked, `${OPTIONS}.update`);
  const canEditWork = canEdit && (status === "option" || status === "shortlisted");
  return {
    canEdit,
    canEditWork,
    canEditFunction: canEditWork && !isSent,
    canSend: canEdit && isUnderWay && status === "option" && !isSent,
    ...movesOn(asked, option),
    ...contactOn(asked, option),
    canReadTalk: isSent && mayTalk(principal, projectId, "read"),
    canWriteToFamily:
      isOpen && isSent && !isGone(option) && mayTalk(principal, projectId, "create"),
  };
}

/**
 * What the person may do with the vendors of a wedding (permission-matrix §5.8, §7 and note 18, D-330): the Vendor
 * Coordinator, its Project Manager and the Super Admin offer them, and only the last two write a yes down. The
 * family hears and answers nothing while a wedding is on hold, and nothing changes on a finished one. The server
 * decides.
 *
 *   const { canOffer, rightsOn } = useVendorOptionPermissions(wedding);
 */
export function useVendorOptionPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
): VendorOptionPermissions {
  const principal = useWeddingPrincipal()(wedding);
  const isOpen = wedding.status !== "closed";
  const isUnderWay = isOpen && wedding.status !== "on_hold";
  const asked: Asked = { principal, projectId: wedding.id, isOpen, isUnderWay };
  return {
    canOpen: holds(asked, `${OPTIONS}.read`),
    canOffer: isOpen && holds(asked, `${OPTIONS}.create`),
    canRemind: isUnderWay && holds(asked, `${OPTIONS}.update`),
    rightsOn: (option) => rightsOf(asked, option),
  };
}
