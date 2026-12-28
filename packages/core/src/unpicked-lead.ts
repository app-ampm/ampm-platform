import type { LeadStatus } from "./schemas/leads.js";

/** The stages a lead reaches by itself, with nobody at AMPM: it opened the demo on the website (D-442). */
export const SELF_REACHED_LEAD_STATUSES: readonly LeadStatus[] = ["demo_offered", "demo_accessed"];

/**
 * Whether nobody at AMPM has picked the lead up: it has no owner, and it is new or in the demo it opened by itself.
 *
 * @example
 * isUnpickedLead({ status: "demo_accessed", ownerUserId: null }); // true
 * isUnpickedLead({ status: "follow_up", ownerUserId: null }); // false
 */
export function isUnpickedLead(lead: {
  readonly status: LeadStatus;
  readonly ownerUserId: string | null;
}): boolean {
  const { status, ownerUserId } = lead;
  return ownerUserId === null && (status === "new" || SELF_REACHED_LEAD_STATUSES.includes(status));
}
