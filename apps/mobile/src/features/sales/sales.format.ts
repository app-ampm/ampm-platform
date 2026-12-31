import {
  formatDay,
  formatDayRange,
  formatMoment,
  leadStatus,
  type LeadActivityType,
  type LeadStatus,
  type LeadView,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/**
 * The pipeline's stages in the order of the lead status machine (`leadStatus` in @ampm/core, which the
 * API's transitions follow): the board's columns, left to right.
 */
export const PIPELINE_STATUSES: readonly LeadStatus[] = leadStatus.options;

/**
 * The board's columns (T2): every stage in order with Converted last, then Closed (lost) leads only
 * when they are asked for, so a board of live work is not padded with the ones that left.
 */
export function boardStatuses(showClosed: boolean): readonly LeadStatus[] {
  return PIPELINE_STATUSES.filter((status) => showClosed || status !== "closed");
}

/** Whether a lead shows while closed leads are hidden: everything but a closed one. */
export function isShownLead(lead: LeadView, showClosed: boolean): boolean {
  return showClosed || lead.status !== "closed";
}

/** A converted or closed lead has left the pipeline (the status machine's terminal states). */
const TERMINAL_STATUSES: readonly LeadStatus[] = ["converted", "closed"];

const STATUS_LABEL: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  introduction_shared: "Introduced",
  demo_offered: "Demo offered",
  demo_accessed: "Demo used",
  follow_up: "Follow-up",
  converted: "Joined",
  closed: "Closed",
};

/**
 * The chip per stage (docs/design/festival-night.md §4): gold where Sales must act (a first contact, a
 * due follow-up), pale gold while the lead has the next move, deep peacock once they have joined, and
 * quiet for a closed lead and the steps in between.
 */
const STATUS_TONE: Record<LeadStatus, StatusTone> = {
  new: "danger",
  contacted: "info",
  introduction_shared: "warning",
  demo_offered: "warning",
  demo_accessed: "info",
  follow_up: "danger",
  converted: "success",
  closed: "neutral",
};

const ACTIVITY_LABEL: Record<LeadActivityType, string> = {
  call: "Call",
  email: "Email",
  whatsapp: "WhatsApp",
  meeting: "Meeting",
  consultation: "Consultation",
  demo: "Demo",
  questionnaire: "Questionnaire",
  call_request: "Call request",
  note: "Note",
};

export function statusLabel(status: LeadStatus): string {
  return STATUS_LABEL[status];
}

export function statusTone(status: LeadStatus): StatusTone {
  return STATUS_TONE[status];
}

export function isOpenLead(status: LeadStatus): boolean {
  return !TERMINAL_STATUSES.includes(status);
}

/** The reason the server keeps on a lead closed by a merge (AC-01.6). */
const MERGED_REASON = "merged";

/** The lead a merged one joined, where its history is now; null for any other lead. */
export function mergedInto(lead: LeadView): string | null {
  return lead.status === "closed" && lead.closedReason === MERGED_REASON
    ? lead.duplicateOfLeadId
    : null;
}

export function activityLabel(type: LeadActivityType): string {
  return ACTIVITY_LABEL[type];
}

/**
 * The funnel stage "Advance" moves an open lead to, or `null` where there is no linear next move: at
 * `follow_up` the lead is converted (its own gold action) or closed, and a terminal lead cannot move. The
 * server's status machine is the authority; this offers only a valid forward transition — but a move past
 * `new` also needs an owner (OWNED_STATUSES), which the caller gates before showing Advance.
 */
export function nextLeadStatus(status: LeadStatus): LeadStatus | null {
  const index = PIPELINE_STATUSES.indexOf(status);
  if (index < 0 || index >= PIPELINE_STATUSES.indexOf("follow_up")) return null;
  return PIPELINE_STATUSES[index + 1] ?? null;
}

/**
 * A lead's tentative dates: "12 to 14 Feb 2027", "28 Feb to 2 Mar 2027",
 * "30 Dec 2027 to 2 Jan 2028", or the one date given. Null when the lead has no dates.
 */
export function formatStay(from: string | null, to: string | null): string | null {
  if (from && to) return formatDayRange(from, to);
  const single = from ?? to;
  return single ? formatDay(single) : null;
}

// A moment on the timeline in the device's time ("5 Nov 2026, 18:02"): the shared formatter, re-exported
// so the sales screens import every one of their formatters from this one module.
export { formatMoment };

/** Where, when and how many, for a lead's own page: "Udaipur or Goa, 12 to 14 Dec 2027, about 250 guests". */
export function leadFacts(lead: LeadView): string | undefined {
  const parts = [
    lead.destinationText,
    formatStay(lead.tentativeDateFrom, lead.tentativeDateTo),
    lead.guestEstimate === null ? null : `about ${lead.guestEstimate} guests`,
  ].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(", ") : undefined;
}

/** The month a lead has in mind, "Dec 2027": a card's room for its dates. Null when none is given. */
function weddingMonth(lead: LeadView): string | null {
  const day = lead.tentativeDateFrom ?? lead.tentativeDateTo;
  return day ? formatDay(day).split(" ").slice(1).join(" ") : null;
}

/** Where, when and how many on a card: "Udaipur or Goa, Dec 2027, 250 guests". */
export function leadPlan(lead: LeadView): string {
  const parts = [
    lead.destinationText,
    weddingMonth(lead),
    lead.guestEstimate === null ? null : `${lead.guestEstimate} guests`,
  ].filter((part): part is string => Boolean(part));
  return parts.length > 0 ? parts.join(", ") : "No plans given yet";
}
