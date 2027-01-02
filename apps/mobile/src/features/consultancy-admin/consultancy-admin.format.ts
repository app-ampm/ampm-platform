import {
  capitalised,
  countWord,
  formatDay,
  HOTEL_ENQUIRY_OPEN_STAGES,
  type BookingMilestoneStatus,
  type HotelEnquiryPipelineView,
  type HotelEnquiryStaffView,
  type HotelEnquiryStatus,
  type HotelProposalInternalView,
  type HotelProposalStatus,
  type ServiceAgreementStatus,
  type SiteVisitStatus,
} from "@ampm/core";
import type { StepState } from "@ampm/ui";

import type { Badge } from "../consultancy/consultancy.format";
import { versionTitle } from "../consultancy/proposal.format";

/*
 * The team's words for where an enquiry and its parts stand. They are written out rather than spread
 * from the client maps (consultancy.format): those phrase statuses for the client ("Waiting for you") and
 * tone them from the client's side, while the team reads the same statuses from its own: `success` done
 * or confirmed, `info` in hand, `warning` waiting on the hotel or the client, `danger` needs the team
 * now, `neutral` closed or not started.
 */

export const staffEnquiryBadge: Record<HotelEnquiryStatus, Badge> = {
  draft: { label: "Draft", tone: "neutral" },
  submitted: { label: "Submitted", tone: "info" },
  awaiting_hotel: { label: "Awaiting hotel", tone: "warning" },
  response_received: { label: "Response received", tone: "info" },
  negotiating: { label: "Negotiating", tone: "warning" },
  visit_scheduled: { label: "Visit scheduled", tone: "info" },
  proposal_received: { label: "Proposal received", tone: "info" },
  client_decision: { label: "Client decision", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "success" },
  closed: { label: "Closed", tone: "neutral" },
};

/**
 * Who holds an enquiry, beside its status: nobody yet is the team's to pick up now (`danger`, needs
 * you), someone is in hand (`info`). One definition for the queue and the enquiry page.
 */
export const UNASSIGNED_BADGE: Badge = { label: "Unassigned", tone: "danger" };
export const ASSIGNED_BADGE: Badge = { label: "Assigned", tone: "info" };

type Holder = Pick<HotelEnquiryStaffView, "assignedUserId" | "assignedUserName">;

/** The holder's name, or null while nobody holds the enquiry (or their record is gone). */
export function holderName(enquiry: Holder): string | null {
  return enquiry.assignedUserId === null ? null : enquiry.assignedUserName;
}

/** A first name and the last name's initial, as the team's pages write owners: "Hema H.". */
export function shortPersonName(name: string): string {
  const [first = "", ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last.charAt(0).toUpperCase()}.` : first;
}

/**
 * Who holds an enquiry, short: "Unassigned" while it is the team's to pick up, else the holder's short
 * name ("Hema H."; "Assigned" when their name is unknown).
 */
export function holderBadge(enquiry: Holder): Badge {
  if (enquiry.assignedUserId === null) return UNASSIGNED_BADGE;
  const name = holderName(enquiry);
  return name ? { label: shortPersonName(name), tone: ASSIGNED_BADGE.tone } : ASSIGNED_BADGE;
}

/** The holder for a screen reader, in full: "Unassigned", "Held by Hema Hotels". */
export function holderSpoken(enquiry: Holder): string {
  if (enquiry.assignedUserId === null) return UNASSIGNED_BADGE.label;
  const name = holderName(enquiry);
  return name ? `Held by ${name}` : ASSIGNED_BADGE.label;
}

/** The line under the owner's name on the enquiry's overview. */
export function ownerCaption(held: boolean, isMine: boolean): string {
  if (!held) return "Nobody on the hotel team has picked it up yet.";
  return isMine ? "It’s yours, and so are its next steps." : "Looks after it for the hotel team.";
}

/**
 * What the queue and the enquiry page say to a staff role without the consultancy grant (the API's
 * 403): not theirs, rather than a fault to retry.
 */
export const ROLE_WITHOUT_GRANT = { title: "Not available for your role" } as const;

/** What a version is called: "Proposal, draft 3" until it is sent, then "Proposal, version 3". */
export function proposalTitle({
  status,
  versionNumber,
}: Pick<HotelProposalInternalView, "status" | "versionNumber">): string {
  return status === "draft" ? `Proposal, draft\u00a0${versionNumber}` : versionTitle(versionNumber);
}

type Standing = Pick<HotelProposalInternalView, "status" | "sharedAt" | "decidedAt">;

/** A version's standing in words: "Sent 15 Nov 2026, waiting for the client’s answer." */
export function proposalStanding(proposal: Standing): string {
  const on = (iso: string | null): string => (iso ? ` ${formatDay(iso)}` : "");
  switch (proposal.status) {
    case "draft":
      return "A draft. The client hasn’t seen it yet.";
    case "shared":
      return `Sent${on(proposal.sharedAt)}, waiting for the client’s answer.`;
    case "revision_requested":
      return "The client asked for changes. Revise it as a new version.";
    case "accepted":
      return `Accepted by the client${on(proposal.decidedAt)}.`;
    case "declined":
      return `Declined by the client${on(proposal.decidedAt)}.`;
    case "superseded":
      return "Replaced by a later version.";
  }
}

const PROPOSAL_TAG: Record<HotelProposalStatus, Badge> = {
  draft: { label: "draft", tone: "neutral" },
  shared: { label: "sent", tone: "warning" },
  revision_requested: { label: "changes asked", tone: "danger" },
  accepted: { label: "accepted", tone: "success" },
  declined: { label: "declined", tone: "neutral" },
  superseded: { label: "replaced", tone: "neutral" },
};

/**
 * The newest proposal in a few words, so the team follows it without opening the enquiry: "Proposal 3,
 * draft", with the tone of what it asks for; null before the first version.
 */
export function proposalTag(latest: HotelEnquiryStaffView["latestProposal"]): Badge | null {
  if (latest === null) return null;
  const { label, tone } = PROPOSAL_TAG[latest.status];
  return { label: `Proposal ${latest.versionNumber}, ${label}`, tone };
}

/** The version the team works on now: the highest number, undefined before the first. */
export function newestVersion(
  items: readonly HotelProposalInternalView[],
): HotelProposalInternalView | undefined {
  return items.reduce<HotelProposalInternalView | undefined>(
    (newest, item) => (newest && newest.versionNumber > item.versionNumber ? newest : item),
    undefined,
  );
}

/** A version that still stands: the API refuses a second proposal while one exists (revise it instead). */
export function isLiveProposal(status: HotelProposalStatus): boolean {
  return status !== "superseded" && status !== "declined";
}

export const staffAgreementBadge: Record<ServiceAgreementStatus, Badge> = {
  draft: { label: "Draft", tone: "neutral" },
  // Read from the team's side: a sent agreement waits on the client; an accepted one needs the team now.
  sent: { label: "With the client", tone: "warning" },
  accepted: { label: "Ready to activate", tone: "danger" },
  active: { label: "Active", tone: "success" },
  completed: { label: "Completed", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const staffVisitBadge: Record<SiteVisitStatus, Badge> = {
  proposed: { label: "Proposed", tone: "warning" },
  confirmed: { label: "Confirmed", tone: "success" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const staffMilestoneBadge: Record<BookingMilestoneStatus, Badge> = {
  pending: { label: "Pending", tone: "info" },
  done: { label: "Done", tone: "success" },
  overdue: { label: "Overdue", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

/** A status or outcome as button words in sentence case: "no_availability" → "No availability". */
export function statusWords(value: string): string {
  const words = value.replace(/_/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Where a site visit sits on the visits Stepper: completed done, a live one current, cancelled off. */
export const visitStepState: Record<SiteVisitStatus, StepState> = {
  proposed: "current",
  confirmed: "current",
  completed: "done",
  cancelled: "upcoming",
};

/** Who the enquiry is for, as the queue names it: the client account, else what is being planned. */
export function enquiryClientTitle(
  enquiry: Pick<HotelEnquiryStaffView, "accountName" | "functionsSummary">,
): string {
  return enquiry.accountName ?? enquiry.functionsSummary ?? "A client";
}

/**
 * How many requests wait on AMPM: "Seven to answer". Nothing until that is known, or for a role without the count.
 */
export function waitingLine(waiting: number | undefined): string | undefined {
  if (waiting === undefined) return undefined;
  return waiting === 0 ? "Nothing to answer" : `${capitalised(countWord(waiting))} to answer`;
}

/**
 * The line under the queue's title: what waits, which its cards say in ivory, and how much is open. "Two to answer, in
 * ivory. Nine open, four with nobody on them yet."
 */
export function queueLine(
  waiting: number | undefined,
  pipeline: Pipeline | undefined,
): string | undefined {
  const toAnswer = waitingLine(waiting);
  const parts = [
    waiting ? `${toAnswer}, in ivory` : toAnswer,
    pipeline ? pipelineLine(pipeline) : undefined,
  ].filter(Boolean);
  return parts.length > 0 ? `${parts.join(". ")}.` : undefined;
}

type Pipeline = Pick<HotelEnquiryPipelineView, "stages" | "unassignedOpen">;

/** How much is open, from the whole pipeline: "Nine open, four with nobody on them yet". */
export function pipelineLine({ stages, unassignedOpen }: Pipeline): string {
  const open = HOTEL_ENQUIRY_OPEN_STAGES.reduce((sum, stage) => sum + stages[stage], 0);
  if (open === 0) return "No enquiry is open";
  const all = `${capitalised(countWord(open))} open`;
  if (unassignedOpen === 0)
    return open === 1 ? `${all}, and it has someone on it` : `${all}, each with someone on it`;
  const nobody = `with nobody on ${unassignedOpen === 1 ? "it" : "them"} yet`;
  return unassignedOpen === open
    ? `${all}, ${nobody}`
    : `${all}, ${countWord(unassignedOpen)} ${nobody}`;
}
