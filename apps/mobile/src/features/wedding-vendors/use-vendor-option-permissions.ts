import type { VendorDecision, VendorOptionItem, WeddingProjectStaffView } from "@ampm/core";
import { can, canDecideVendor, canTransition, vendorDecisionsFrom } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

import { isGone } from "./vendor-options.format";

const OPTIONS = "vendors.vendor_assignments_client_decisions";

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
}

export interface VendorOptionPermissions {
  /** Whether the wedding has a Vendors tab for them. */
  readonly canOpen: boolean;
  readonly canOffer: boolean;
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
    };
  };
  return {
    canOpen: may(`${OPTIONS}.read`),
    canOffer: isOpen && may(`${OPTIONS}.create`),
    rightsOn,
  };
}
