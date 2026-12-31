import { formatNearDay, relativeDay, type LeadView } from "@ampm/core";

import { firstName, isCallDue } from "./lead-signals";
import { cameIn } from "./sales.format";

/** What an open lead waits for: someone to have it, the call that is due, one that is planned, the first, or a plan. */
export type LeadNextStepKind = "owner" | "due" | "planned" | "first" | "none";

export interface LeadNextStep {
  readonly kind: LeadNextStepKind;
  readonly title: string;
  /** What to do about it. */
  readonly words: string;
}

/**
 * The one thing an open lead needs next, for the card at the head of its page.
 *
 *   leadNextStep(lead, new Date()) // { kind: "due", title: "Call Rohit today", … }
 */
export function leadNextStep(lead: LeadView, now: Date): LeadNextStep {
  const name = firstName(lead.name);
  const { nextFollowUpAt: callAt } = lead;
  if (lead.ownerUserId === null) {
    return {
      kind: "owner",
      title: `Nobody looks after ${name} yet`,
      words: "Take the lead on, then call and tell us how it went.",
    };
  }
  if (callAt && isCallDue(lead, now.getTime())) {
    const isToday = relativeDay(callAt, now) === "Today";
    return {
      kind: "due",
      title: isToday ? `Call ${name} today` : `The call was due ${formatNearDay(callAt, now)}`,
      words: "Add a note once you’ve spoken, and pick when to call again.",
    };
  }
  if (callAt) {
    return {
      kind: "planned",
      title: `Call ${name} on ${formatNearDay(callAt, now)}`,
      words: "The next call is planned. If they are ready before that, invite them.",
    };
  }
  if (lead.status === "new") {
    const demo = lead.requestedDemo ? " and asked for a demo" : "";
    return {
      kind: "first",
      title: "Make the first call",
      words: `They came in ${cameIn(lead, now)}${demo}. Add a note once you’ve spoken, and pick when to call again.`,
    };
  }
  return {
    kind: "none",
    title: "Plan the next call",
    words: "No next step is set. Add a note of how it stands, and pick when to call again.",
  };
}
