import type { VendorAssignmentStatus, VendorDecision } from "@ampm/core";

import type { PolicyPrincipal } from "./engine";
import { canTransition, hasTransition } from "./transitions";

const ENTITY = "vendor_assignment";
const UNDECIDED: readonly VendorAssignmentStatus[] = ["option", "shortlisted"];
const DECISIONS: readonly VendorDecision[] = ["interested", "shortlisted", "selected", "declined"];

/** "Interested" keeps an option where it is, so it is said by whoever may shortlist it. */
const moveOf = (decision: VendorDecision): Exclude<VendorDecision, "interested"> =>
  decision === "interested" ? "shortlisted" : decision;

/**
 * What a family can still say of a vendor that stands here (permission-matrix §7): yes at once, or no after
 * shortlisting it. Nothing once it is chosen, turned down or cancelled.
 *
 * @example
 * vendorDecisionsFrom("shortlisted"); // ["selected", "declined"]
 */
export function vendorDecisionsFrom(status: VendorAssignmentStatus): readonly VendorDecision[] {
  // A signed vendor goes back to chosen when its contract ends (D-335): that is the System's move, never an answer.
  if (!UNDECIDED.includes(status)) return [];
  return DECISIONS.filter((decision) => {
    if (decision === "interested") return status === "option";
    return decision !== status && hasTransition(ENTITY, status, decision);
  });
}

/**
 * Whether this person may give or write down this answer now (permission-matrix §7): a representative of the
 * wedding for the family, and for AMPM the Vendor Coordinator, its Project Manager or the Super Admin, a yes
 * excepted for the Vendor Coordinator.
 *
 * @example
 * canDecideVendor(principal, { projectId, status: "option" }, "selected"); // false for the Vendor Coordinator
 */
export function canDecideVendor(
  principal: PolicyPrincipal,
  { projectId, status }: { readonly projectId: string; readonly status: VendorAssignmentStatus },
  decision: VendorDecision,
): boolean {
  return (
    vendorDecisionsFrom(status).includes(decision) &&
    canTransition(principal, ENTITY, status, moveOf(decision), { projectId }) !== null
  );
}
