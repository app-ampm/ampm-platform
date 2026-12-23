import type { VendorAssignmentStatus, VendorDeliverableStatus } from "@ampm/core";

import { decide, type PolicyPrincipal } from "./engine";
import { canTransition, hasTransition } from "./transitions";

const DELIVERABLES = "vendors.vendor_deliverables";
const DELIVERABLE = "vendor_deliverable";
const VENDOR = "vendor_assignment";
const WEDDING_VENDORS = "vendors.vendor_assignments_client_decisions";
const CONTRACTS = "budget.contracts_vendors_hotels";

/** The order a deliverable's next steps are offered in. */
const NEXT: readonly VendorDeliverableStatus[] = [
  "accepted",
  "delivered",
  "in_progress",
  "rejected",
];

/**
 * Whether this person reads what a wedding's vendors have to bring (permission-matrix §5.8): whoever is given it to
 * read, and Hospitality on its own weddings, which marks what arrived and so has to see the list.
 *
 * @example
 * canReadDeliverables({ type: "staff", userId, roles: ["HL"], projectIds: [projectId] }, projectId); // true
 */
export function canReadDeliverables(principal: PolicyPrincipal, projectId: string): boolean {
  const marks = { projectId, fields: ["delivered"] } as const;
  return (
    decide(principal, `${DELIVERABLES}.read`, { projectId }).allowed ||
    decide(principal, `${DELIVERABLES}.update`, marks).allowed
  );
}

/**
 * Where this person may move a deliverable that stands here (permission-matrix §7), what usually comes next first.
 *
 * @example
 * deliverableMoves(hospitality, projectId, "pending"); // ["delivered"]
 */
export function deliverableMoves(
  principal: PolicyPrincipal,
  projectId: string,
  from: VendorDeliverableStatus,
): readonly VendorDeliverableStatus[] {
  return NEXT.filter(
    (to) => canTransition(principal, DELIVERABLE, from, to, { projectId }) !== null,
  );
}

/**
 * Whether this person reads what vendors do for AMPM over all its weddings: every wedding's vendors, and what AMPM
 * has on paper with them. Somebody who reads their own weddings' alone would be shown a count that is not one.
 *
 * @example
 * canReadVendorWork({ type: "staff", userId, roles: ["PM"], projectIds: [] }); // false
 */
export const canReadVendorWork = (principal: PolicyPrincipal): boolean =>
  decide(principal, `${WEDDING_VENDORS}.read`, {}).allowed &&
  decide(principal, `${CONTRACTS}.read`, { side: "vendor" }).allowed;

/** Whether §7 has the move at all, whoever makes it: one it lacks is a conflict and not a refusal. */
export const isDeliverableMove = (
  from: VendorDeliverableStatus,
  to: VendorDeliverableStatus,
): boolean => hasTransition(DELIVERABLE, from, to);

/** What decides where a chosen vendor stands. */
export interface VendorDeliveryFacts {
  /** A contract with it is signed, and has not been ended. */
  readonly isSigned: boolean;
  /** Something it has to bring is under way, or has come. */
  readonly isUnderWay: boolean;
}

/**
 * The System's next move of a vendor on a wedding (permission-matrix §7), from its contracts and its work; null when
 * it stands where it should. One the family is still deciding on, or that is finished or gone, never moves so.
 *
 * @example
 * vendorNextStanding("selected", { isSigned: true, isUnderWay: false }); // "contracted"
 */
export function vendorNextStanding(
  status: VendorAssignmentStatus,
  { isSigned, isUnderWay }: VendorDeliveryFacts,
): "selected" | "contracted" | "delivering" | null {
  switch (status) {
    case "selected":
      return isSigned ? "contracted" : null;
    case "contracted":
      if (!isSigned) return "selected";
      return isUnderWay ? "delivering" : null;
    case "delivering":
      return isSigned ? null : "selected";
    default:
      return null;
  }
}

/**
 * Whether this person may say that a vendor is finished (permission-matrix §7): the wedding's Project Manager, once
 * it is at work. That everything it had to bring is accepted is for the caller to know.
 *
 * @example
 * canFinishVendor(projectManager, { projectId, status: "delivering" }); // true
 */
export const canFinishVendor = (
  principal: PolicyPrincipal,
  { projectId, status }: { readonly projectId: string; readonly status: VendorAssignmentStatus },
): boolean => canTransition(principal, VENDOR, status, "completed", { projectId }) !== null;
