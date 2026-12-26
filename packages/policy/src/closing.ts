import type { ClosingKey } from "@ampm/core";

import type { Subject } from "./conditions";
import { can, type PolicyPrincipal } from "./engine";

/** The eight items of a wedding's closing list (permission-matrix §5.15). */
export const CLOSING_ITEMS = "closure.closure_checklist_items";

/** What an item is about, for the roles that have some of them; the last two are the Project Manager's and the Super Admin's. */
const ABOUT: Readonly<Partial<Record<ClosingKey, Subject>>> = {
  departures: "departures",
  lost_and_found: "lost_and_found",
  vendors_finished: "vendor_completion",
  vendors_paid: "final_accounts",
  last_invoice: "final_accounts",
  final_account: "final_accounts",
};

/** Every subject a role may have its items by. */
export const CLOSING_SUBJECTS: readonly Subject[] = [...new Set(Object.values(ABOUT))];

/**
 * Whether somebody reads this item of a wedding, or ticks it and asks to close without it.
 *
 * @example
 * mayOnClosing(hospitality, "update", "departures", projectId); // true on their own weddings
 * mayOnClosing(hospitality, "read", "vendors_paid", projectId); // false
 */
export function mayOnClosing(
  principal: PolicyPrincipal,
  action: "read" | "update",
  key: ClosingKey,
  projectId: string,
): boolean {
  const about = ABOUT[key];
  return can(principal, `${CLOSING_ITEMS}.${action}`, {
    projectId,
    subjects: about ? [about] : [],
  });
}
