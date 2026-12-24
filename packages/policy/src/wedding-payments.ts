import type { BudgetSide } from "@ampm/core";

import { SIDES } from "./conditions";
import { decide, type PolicyPrincipal } from "./engine";

/** What a member of staff does with what a client pays for their wedding, milestone by milestone. */
export type MilestoneAction = "create" | "read" | "update" | "delete";

/** What a member of staff does with a bill from a hotel or a vendor. */
export type BillAction = "create" | "read" | "update";

const MILESTONES = "crm.payment_milestones";
const BILLS = "budget.invoices_received_vendors_hotels";
const PAID_OUT = "crm.payments_outbound";

/**
 * Whether this person may do this with a wedding's payment milestones, and so with their invoices and with what
 * was paid on them: permission-matrix §5.2 and §5.7 give the three rows to the same people.
 *
 * @example
 * canMilestones(principal, "update", projectId); // true for Finance and the Super Admin
 */
export const canMilestones = (
  principal: PolicyPrincipal,
  action: MilestoneAction,
  projectId: string,
): boolean => decide(principal, `${MILESTONES}.${action}`, { projectId }).allowed;

/**
 * Whose bills on a wedding this person reaches (permission-matrix §5.7), for one action: the hotels', the
 * vendors', or none. RESTRICTED-FINANCE throughout.
 *
 * @example
 * billReach({ type: "staff", userId, roles: ["HT"] }, "create", projectId); // ["hotel"]
 */
export const billReach = (
  principal: PolicyPrincipal,
  action: BillAction,
  projectId: string,
): readonly BudgetSide[] =>
  SIDES.filter((side) => decide(principal, `${BILLS}.${action}`, { projectId, side }).allowed);

/**
 * Whether this person writes down what AMPM paid a hotel or a vendor, or takes it off again: Finance and the
 * Super Admin, whoever wrote the bill down.
 *
 * @example
 * canPayOut(principal, projectId);
 */
export const canPayOut = (principal: PolicyPrincipal, projectId: string): boolean =>
  decide(principal, `${PAID_OUT}.create`, { projectId }).allowed;

/** Stands for a wedding they are on, to ask what being on one gives. */
const THEIR_WEDDING = "a-wedding-they-are-on";

/** How far a member of staff reads over every wedding at once. */
export interface AcrossWeddings<T> {
  readonly everywhere: T;
  /** On the weddings they are on; it holds at least what `everywhere` does. */
  readonly onTheirs: T;
}

const across = <T>(
  principal: PolicyPrincipal,
  read: (as: PolicyPrincipal, projectId?: string) => T,
): AcrossWeddings<T> => ({
  everywhere: read(principal),
  onTheirs: read({ ...principal, projectIds: [THEIR_WEDDING] }, THEIR_WEDDING),
});

/**
 * Whose payment milestones this person reads over every wedding, every role they hold taken together.
 *
 * @example
 * milestonesAcross({ type: "staff", userId, roles: ["PM"] }); // { everywhere: false, onTheirs: true }
 */
export const milestonesAcross = (principal: PolicyPrincipal): AcrossWeddings<boolean> =>
  across(principal, (as, projectId) =>
    principal.type === "staff"
      ? decide(as, `${MILESTONES}.read`, projectId === undefined ? {} : { projectId }).allowed
      : false,
  );

/**
 * The same for the bills of hotels and vendors, side by side.
 *
 * @example
 * billsAcross({ type: "staff", userId, roles: ["HT"] }).everywhere; // ["hotel"]
 */
export const billsAcross = (principal: PolicyPrincipal): AcrossWeddings<readonly BudgetSide[]> =>
  across(principal, (as, projectId) =>
    SIDES.filter(
      (side) =>
        principal.type === "staff" &&
        decide(as, `${BILLS}.read`, projectId === undefined ? { side } : { projectId, side })
          .allowed,
    ),
  );
