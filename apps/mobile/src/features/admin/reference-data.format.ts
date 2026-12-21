import type { ReferenceServiceType, ServiceCategory } from "@ampm/core";

/*
 * The words of the lists people pick from (Admin-Lists, TW-93, D-237): how leads find AMPM, and the
 * services it offers.
 */

export const SERVICE_CATEGORY_LABEL: Record<ServiceCategory, string> = {
  hotel_assistance: "Help with hotels",
  design: "Design",
  vendor_coordination: "Working with vendors",
  full_management: "The whole wedding",
  other: "Something else",
};

/** Said under a list that has a dashed choice in it. */
export const RETIRED_NOTE = "A dashed one is no longer offered. What already has it keeps it.";

/** Whether the client pays for a service on top of their plan. */
export function chargeLabel(type: Pick<ReferenceServiceType, "chargeable">): string {
  return type.chargeable ? "Paid for on top of the plan" : "In the plan";
}

/** "No leads", "1 lead", "12 leads". */
export function leadCountLabel(count: number): string {
  if (count === 0) return "No leads";
  return count === 1 ? "1 lead" : `${count} leads`;
}

/** What a screen reader hears for one choice: "Fair, 1 lead, no longer offered". */
export function choiceSummary(name: string, isActive: boolean, detail: string): string {
  return isActive ? `${name}, ${detail}` : `${name}, ${detail}, no longer offered`;
}
