import {
  isVendorGoingAhead,
  type VendorDeliverableStatus,
  type VendorOptionItem,
  type WeddingProjectStaffView,
} from "@ampm/core";
import { can, canFinishVendor, canReadDeliverables, deliverableMoves } from "@ampm/policy";

import { useWeddingPrincipal } from "@/features/weddings/use-wedding-permissions";

const DELIVERABLES = "vendors.vendor_deliverables";

/** What the person may do with what one vendor brings. */
export interface DeliveryRights {
  /** Read the list, from the day the family chose the vendor. */
  readonly canRead: boolean;
  readonly canAdd: boolean;
  readonly canEdit: boolean;
  readonly canRemove: boolean;
  /** Where they may move one that stands here, what usually comes next first. */
  readonly movesFrom: (status: VendorDeliverableStatus) => readonly VendorDeliverableStatus[];
  /** Say that the vendor is finished, once it can be said. */
  readonly canFinish: boolean;
}

/**
 * What the person may do with what a vendor brings to a wedding (permission-matrix §5.8 and §7, D-335): the Vendor
 * Coordinator and the wedding's Project Manager keep the list, Hospitality marks what arrived, and only the Project
 * Manager accepts it and says the vendor is finished. Nothing changes once it is, or on a finished wedding. The
 * server decides.
 *
 *   const { canRead, movesFrom } = useDeliveryPermissions(wedding, option);
 */
export function useDeliveryPermissions(
  wedding: Pick<WeddingProjectStaffView, "id" | "status" | "projectLead">,
  { status }: Pick<VendorOptionItem, "status">,
): DeliveryRights {
  const principal = useWeddingPrincipal()(wedding);
  const projectId = wedding.id;
  const isGoingAhead = isVendorGoingAhead(status);
  const isOpen = isGoingAhead && wedding.status !== "closed";
  const may = (action: string): boolean =>
    isOpen && principal !== null && can(principal, `${DELIVERABLES}.${action}`, { projectId });
  return {
    canRead:
      (isGoingAhead || status === "completed") &&
      principal !== null &&
      canReadDeliverables(principal, projectId),
    canAdd: may("create"),
    // Hospitality marks what arrived and changes nothing else.
    canEdit: may("create") && may("update"),
    canRemove: may("delete"),
    movesFrom: (from) =>
      isOpen && principal !== null ? deliverableMoves(principal, projectId, from) : [],
    canFinish:
      isOpen &&
      principal !== null &&
      canFinishVendor(principal, { projectId, status: "delivering" }),
  };
}
