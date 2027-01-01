import {
  capitalised,
  countWord,
  formatNearDay,
  isUnpickedLead,
  type LeadStatus,
  type LeadView,
} from "@ampm/core";

import { cameIn, isOpenLead, leadPlan, mergedInto, statusLabel } from "./sales.format";

/*
 * What a lead needs next, worked out from its own fields: the line at the foot of its card, the leads to
 * call today, and the one to start with. Pure; the clock is passed in.
 */

/** One line on a lead's card or row: what is next, or what is late (`isAlert`). */
export interface LeadSignal {
  readonly key: string;
  readonly text: string;
  readonly isAlert: boolean;
}

const startOfDay = (time: number): number => new Date(time).setHours(0, 0, 0, 0);

/** Whether the follow-up someone set for the lead is for today or already past. */
export function isCallDue(lead: LeadView, now: number): boolean {
  if (!lead.nextFollowUpAt || !isOpenLead(lead.status)) return false;
  return startOfDay(Date.parse(lead.nextFollowUpAt)) <= startOfDay(now);
}

function followUpSignal(lead: LeadView, followUpAt: string, now: number): LeadSignal {
  const isLate = startOfDay(Date.parse(followUpAt)) < startOfDay(now);
  const day = formatNearDay(followUpAt, new Date(now));
  if (isLate) return { key: "call", text: `Call was due ${day}`, isAlert: true };
  if (isCallDue(lead, now)) return { key: "call", text: "Call today", isAlert: true };
  return { key: "call", text: `Call on ${day}`, isAlert: false };
}

/**
 * Where a lead is when no call is planned: nobody has it yet (said so, as not everybody who reads it may give it to
 * someone), or it waits for the first call, and it says when it came. Any other has none.
 */
function noFollowUpSignals(lead: LeadView, now: number): readonly LeadSignal[] {
  const isUnpicked = isUnpickedLead(lead);
  if (lead.status !== "new" && !isUnpicked) {
    return [{ key: "none", text: "No next step", isAlert: true }];
  }
  const next = isUnpicked ? "Nobody has it yet" : "Make the first call";
  return [
    { key: "first", text: next, isAlert: false },
    { key: "came", text: `Came in ${cameIn(lead, new Date(now))}`, isAlert: false },
  ];
}

function endedSignal(lead: LeadView, now: number): LeadSignal {
  if (lead.status === "converted") {
    const day = lead.convertedAt ? ` ${formatNearDay(lead.convertedAt, new Date(now))}` : "";
    return { key: "joined", text: `Joined${day}`, isAlert: false };
  }
  const reason = mergedInto(lead) === null ? lead.closedReason : "Merged into another lead";
  return { key: "closed", text: reason ?? "Closed", isAlert: false };
}

/**
 * What a lead's card or row says under the plan: the next step or what is late, always first, then the flags Sales acts
 * on (they asked for a demo, they may already be in the list).
 *
 *   leadSignals(lead, Date.now()) // [{ text: "Call today", isAlert: true, … }]
 */
export function leadSignals(lead: LeadView, now: number): readonly LeadSignal[] {
  if (!isOpenLead(lead.status)) return [endedSignal(lead, now)];
  const wantsDemo =
    lead.requestedDemo && !["demo_offered", "demo_accessed", "follow_up"].includes(lead.status);
  return [
    ...(lead.nextFollowUpAt
      ? [followUpSignal(lead, lead.nextFollowUpAt, now)]
      : noFollowUpSignals(lead, now)),
    ...(wantsDemo ? [{ key: "demo", text: "Asked for a demo", isAlert: false }] : []),
    ...(lead.duplicateOfLeadId
      ? [{ key: "duplicate", text: "Maybe a duplicate", isAlert: true }]
      : []),
  ];
}

/**
 * The lead to start with, in gold: the call that has waited longest among those due, else the oldest lead nobody has
 * picked up. Null when neither is there.
 */
export function leadToStartWith(leads: readonly LeadView[], now: number): LeadView | null {
  const due = leads
    .filter((lead) => isCallDue(lead, now))
    .sort((a, b) => Date.parse(a.nextFollowUpAt ?? "") - Date.parse(b.nextFollowUpAt ?? ""));
  if (due[0]) return due[0];
  const unowned = leads
    .filter((lead) => isUnpickedLead(lead) && !lead.nextFollowUpAt)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  return unowned[0] ?? null;
}

/** The name to call someone by in a sentence: "Rohit" of "Rohit Malhotra". */
export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/** The line under the page's title: "Four need a call today. Start with Rohit." */
export function pipelineSummary(leads: readonly LeadView[], now: number): string | undefined {
  const start = leadToStartWith(leads, now);
  if (!start) return leads.length > 0 ? "No call is due today." : undefined;
  const due = leads.filter((lead) => isCallDue(lead, now)).length;
  if (due === 0) return `Nobody looks after ${firstName(start.name)} yet.`;
  const calls = `${capitalised(countWord(due))} ${due === 1 ? "needs" : "need"} a call today.`;
  return `${calls} Start with ${firstName(start.name)}.`;
}

/** The leads of each stage, in the order they arrived. */
export function leadsByStage(
  leads: readonly LeadView[],
): ReadonlyMap<LeadStatus, readonly LeadView[]> {
  const stages = new Map<LeadStatus, LeadView[]>();
  for (const lead of leads) {
    const stage = stages.get(lead.status);
    if (stage) stage.push(lead);
    else stages.set(lead.status, [lead]);
  }
  return stages;
}

/** What a lead's card says to a screen reader: one button, so its label carries all that it shows. */
export function leadCardLabel(lead: LeadView, now: number): string {
  return [
    lead.name,
    statusLabel(lead.status),
    leadPlan(lead),
    ...leadSignals(lead, now).map(({ text }) => text),
    lead.ownerName ? `looked after by ${lead.ownerName}` : "no owner",
  ].join(", ");
}
