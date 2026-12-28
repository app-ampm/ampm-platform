import { isUnpickedLead, type LeadStatus, type LeadView } from "@ampm/core";

import { isCallDue } from "./lead-signals";
import { isOpenLead, isShownLead, leadPlan } from "./sales.format";

/*
 * Which lead comes first in the team's new look: whoever needs something from AMPM, then the rest as they came, then
 * those who left. Pure; the clock is passed in.
 */

/** What a lead needs, the most pressing first. */
type Need = "call" | "owner" | "next_step" | "nothing" | "ended";

const RANK: Record<Need, number> = { call: 0, owner: 1, next_step: 2, nothing: 3, ended: 4 };

function needOf(lead: LeadView, now: number): Need {
  if (!isOpenLead(lead.status)) return "ended";
  if (isCallDue(lead, now)) return "call";
  if (isUnpickedLead(lead)) return "owner";
  if (lead.status === "new") return "nothing";
  return lead.nextFollowUpAt === null ? "next_step" : "nothing";
}

/** Of two that need the same: the call due longest, the lead longest without an owner, else as they came. */
function byWait(need: Need, a: LeadView, b: LeadView): number {
  if (need === "call")
    return Date.parse(a.nextFollowUpAt ?? "") - Date.parse(b.nextFollowUpAt ?? "");
  return need === "owner" ? Date.parse(a.createdAt) - Date.parse(b.createdAt) : 0;
}

/**
 * The leads in the order to look at them. The first is the one `pipelineSummary` says to start with.
 *
 *   inOrderOfNeed(page.items, Date.now());
 */
export function inOrderOfNeed(leads: readonly LeadView[], now: number): readonly LeadView[] {
  const needs = new Map(leads.map((lead) => [lead.id, needOf(lead, now)] as const));
  const need = (lead: LeadView): Need => needs.get(lead.id) ?? "nothing";
  return [...leads].sort((a, b) => RANK[need(a)] - RANK[need(b)] || byWait(need(a), a, b));
}

/** How many a phone puts before the rest. */
const FIRST_SHOWN = 4;

/** The leads to call first, for the top of a phone's page: those that need something, and only a few. */
export function leadsToCallFirst(leads: readonly LeadView[], now: number): readonly LeadView[] {
  return inOrderOfNeed(leads, now)
    .filter((lead) => RANK[needOf(lead, now)] <= RANK.next_step)
    .slice(0, FIRST_SHOWN);
}

/** The leads a list shows: closed ones only when they are asked for, by themselves or with the rest. */
export function shownLeads(
  leads: readonly LeadView[],
  stage: LeadStatus | undefined,
  showClosed: boolean,
): readonly LeadView[] {
  return leads.filter((lead) => isShownLead(lead, showClosed || stage === "closed"));
}

/** Where and when, without the guests a table gives a column of their own: "Udaipur or Goa, Dec 2027". */
export function leadPlace(lead: LeadView): string {
  return leadPlan({ ...lead, guestEstimate: null });
}
