import type { ReferenceServiceType, ServiceCategory } from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/*
 * The words the TW-93 reference-data screen (D-237) puts on lead sources and service types.
 */

/** The screen's three tabs, in order. */
export const REFERENCE_TABS = [
  { value: "sources", label: "Lead sources" },
  { value: "services", label: "Service types" },
  { value: "questionnaire", label: "Questionnaire" },
] as const;
export type ReferenceTab = (typeof REFERENCE_TABS)[number]["value"];

export function isReferenceTab(value: string): value is ReferenceTab {
  return REFERENCE_TABS.some((tab) => tab.value === value);
}

export const SERVICE_CATEGORY_LABEL: Record<ServiceCategory, string> = {
  hotel_assistance: "Hotel assistance",
  design: "Design",
  vendor_coordination: "Vendor coordination",
  full_management: "Full management",
  other: "Other",
};

/** A row's status chip: on offer, or retired (kept for the records filed under it). */
export function activeChip(isActive: boolean): { label: string; tone: StatusTone } {
  return isActive ? { label: "Active", tone: "success" } : { label: "Retired", tone: "neutral" };
}

/** Whether the client pays for a service on top of their plan. */
export function chargeLabel(type: Pick<ReferenceServiceType, "chargeable">): string {
  return type.chargeable ? "Charged on top of the plan" : "Included in the plan";
}

/** "No leads", "1 lead", "12 leads". */
export function leadCountLabel(count: number): string {
  if (count === 0) return "No leads";
  return count === 1 ? "1 lead" : `${count} leads`;
}
