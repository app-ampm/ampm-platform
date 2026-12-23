import type { VendorDecision, VendorOptionItem, WeddingProjectStaffView } from "@ampm/core";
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
  /** The answers of the family's they may write down now. */
  readonly decisions: readonly VendorDecision[];
  /** Read who to ring there. */
  readonly canRing: boolean;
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
  const projectId = wedding.id;
  const may = (key: string): boolean => principal !== null && can(principal, key, { projectId });
  const isOpen = wedding.status !== "closed";
  const isUnderWay = isOpen && wedding.status !== "on_hold";
  const rightsOn = (option: VendorOptionItem): VendorOptionRights => {
    const { status, presentedAt } = option;
    const isSent = presentedAt !== null;
    const canEdit = isOpen && may(`${OPTIONS}.update`);
    const canEditWork = canEdit && (status === "option" || status === "shortlisted");
    const mayMove = (to: string): boolean =>
      principal !== null &&
      canTransition(principal, "vendor_assignment", status, to, { projectId }) !== null;
    const mayWrite = (decision: VendorDecision): boolean =>
      principal !== null && canDecideVendor(principal, { projectId, status }, decision);
    return {
      canEdit,
      canEditWork,
      canEditFunction: canEditWork && !isSent,
      canSend: canEdit && isUnderWay && status === "option" && !isSent,
      canTakeOff: isOpen && mayMove("cancelled"),
      decisions: isUnderWay && isSent ? vendorDecisionsFrom(status).filter(mayWrite) : [],
      canRing: !isGone(option) && may("vendors.vendor_contacts.read"),
      canReadOpinion: !isGone(option) && may("vendors.vendor_internal_rating_notes.read"),
      canReadTalk: isSent && mayTalk(principal, projectId, "read"),
      canWriteToFamily:
        isOpen && isSent && !isGone(option) && mayTalk(principal, projectId, "create"),
    };
  };
  return {
    canOpen: may(`${OPTIONS}.read`),
    canOffer: isOpen && may(`${OPTIONS}.create`),
    canRemind: isUnderWay && may(`${OPTIONS}.update`),
    rightsOn,
  };
}
