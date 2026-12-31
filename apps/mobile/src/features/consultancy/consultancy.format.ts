import {
  clientAmount,
  figureText,
  formatAmount,
  formatDay,
  formatDayRange,
  type BookingMilestoneStatus,
  type BookingMilestoneType,
  type HotelEnquiryOutcome,
  type HotelEnquiryStatus,
  type HotelProposalDecision,
  type HotelProposalStatus,
  type Money,
  type ServiceAgreementStatus,
  type SiteVisitStatus,
} from "@ampm/core";
import type { IconName, StatusTone, StepState } from "@ampm/ui";

/** A status rendered as a labelled, toned StatusChip (docs/design/festival-night.md §5). */
export interface Badge {
  readonly label: string;
  readonly tone: StatusTone;
  /** In place of the tone's own icon. */
  readonly icon?: IconName;
}

/** What asking a hotel says to a client whose plan does not open it. */
export const ASKING_CLOSED = {
  title: "Ask hotels once you have a plan",
  description: "Then pick any hotel and your dates, and we talk to them for you.",
} as const;

interface EnquiryState {
  readonly status: HotelEnquiryStatus;
  readonly outcome: HotelEnquiryOutcome | null;
  readonly proposalAnswer: HotelProposalDecision | null;
}

export const agreementBadge: Record<ServiceAgreementStatus, Badge> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Waiting for you", tone: "danger" },
  // Accepted by the client, waiting for AMPM to activate it.
  accepted: { label: "Accepted", tone: "warning" },
  active: { label: "Active", tone: "success" },
  completed: { label: "Completed", tone: "neutral" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const visitBadge: Record<SiteVisitStatus, Badge> = {
  proposed: { label: "Proposed", tone: "info" },
  confirmed: { label: "Confirmed", tone: "success" },
  completed: { label: "Completed", tone: "success" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const proposalBadge: Record<HotelProposalStatus, Badge> = {
  draft: { label: "Draft", tone: "neutral" },
  shared: { label: "Waiting for you", tone: "danger" },
  revision_requested: { label: "Changes asked", tone: "warning" },
  accepted: { label: "Accepted", tone: "success" },
  declined: { label: "Declined", tone: "neutral" },
  superseded: { label: "Replaced", tone: "neutral" },
};

export const milestoneBadge: Record<BookingMilestoneStatus, Badge> = {
  pending: { label: "Pending", tone: "info" },
  done: { label: "Done", tone: "success" },
  overdue: { label: "Overdue", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

const MILESTONE_TYPE_LABEL: Record<BookingMilestoneType, string> = {
  hold_placed: "Hold placed",
  contract_sent: "Contract sent",
  contract_signed: "Contract signed",
  advance_paid: "Advance payment",
  rooming_list_due: "Rooming list",
  balance_due: "Balance due",
  confirmed: "Confirmed booking",
};

export function milestoneTypeLabel(type: BookingMilestoneType): string {
  return MILESTONE_TYPE_LABEL[type];
}

const EVENT_LABEL: Record<string, string> = {
  submitted: "Enquiry sent",
  sent_to_hotel: "Sent to the hotel",
  hotel_response: "Hotel responded",
  negotiation_note: "Negotiation update",
  client_update: "Update from AMPM",
  status_change: "Status changed",
  visit: "Site visit",
  // What the client said to a proposal; one AMPM sends is an update from AMPM (D-273).
  proposal: "Answer on the proposal",
};

/** A human label for a client-visible timeline event type. */
export function eventLabel(type: string): string {
  return EVENT_LABEL[type] ?? type.replace(/_/g, " ");
}

/**
 * The client's view of an enquiry's progress (Portal-Enquiries): five steps over the ten statuses. The
 * third says only that the hotel answered, never what: a hotel that is full has replied too (D-261).
 */
export const ENQUIRY_STEPS = [
  { key: "asked", label: "Asked" },
  { key: "checking", label: "Hotel checking" },
  { key: "answer", label: "Answer" },
  { key: "proposal", label: "Proposal" },
  { key: "yes", label: "Your yes" },
] as const;

/**
 * The step each status stands at, in the machine's order (packages/policy statuses.ts): once sent, it has
 * been asked and the hotel is next; the hotel's answer leaves the proposal to come, through negotiating
 * and a visit; and a confirmed enquiry has every step done.
 */
const ENQUIRY_STEP_AT: Record<HotelEnquiryStatus, number> = {
  draft: -1,
  submitted: 1,
  awaiting_hotel: 1,
  response_received: 3,
  negotiating: 3,
  visit_scheduled: 3,
  proposal_received: 3,
  client_decision: 4,
  confirmed: ENQUIRY_STEPS.length,
  closed: ENQUIRY_STEPS.length,
};

/**
 * The Stepper's `current` for an enquiry: the steps before it are done. Null for an enquiry closed
 * without a booking: its chip says how it closed, and a stepper stopped part-way would read as work
 * still in progress.
 */
export function enquiryStep(enquiry: EnquiryState): number | null {
  if (enquiry.status === "closed" && enquiry.outcome !== "booked") return null;
  // Accepted: the client has nothing left to decide, though AMPM has yet to confirm the booking.
  if (enquiry.status === "client_decision" && enquiry.proposalAnswer === "accepted")
    return ENQUIRY_STEPS.length;
  return ENQUIRY_STEP_AT[enquiry.status];
}

/**
 * Each booking milestone's Stepper state, in the order given. Milestones finish out of order, so each
 * carries its own: done ones done, the first open one (what comes next) and every overdue one current,
 * the rest upcoming. The staff screens (consultancy-admin.format) read them the same way.
 */
export function milestoneStepStates(statuses: readonly BookingMilestoneStatus[]): StepState[] {
  const next = statuses.findIndex((status) => status === "pending" || status === "overdue");
  return statuses.map((status, index) => {
    if (status === "done") return "done";
    return status === "overdue" || index === next ? "current" : "upcoming";
  });
}

export function guestsLabel(count: number): string {
  return count === 1 ? "1 guest" : `${figureText(count)} guests`;
}

interface EnquiryFacts {
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly datesFlexible: boolean;
  readonly guestEstimate: number;
  readonly roomsRequired: number | null;
  readonly budgetMin?: Money | null;
  readonly budgetMax?: Money | null;
}

/** The client's stated budget as one label: a single amount, a "lo–hi" range, or null when none was given. */
function budgetLabel(min: Money | null | undefined, max: Money | null | undefined): string | null {
  const show = (m: Money): string => formatAmount(clientAmount(m.minor, m.currency));
  if (min && max) return min.minor === max.minor ? show(min) : `${show(min)}–${show(max)}`;
  const only = min ?? max;
  return only ? show(only) : null;
}

/** An enquiry's stay as one data line: "12 to 14 Feb 2027, 300 guests, 80 rooms, flexible dates". */
export function enquiryFacts(enquiry: EnquiryFacts): string {
  const stay = formatDayRange(enquiry.dateFrom, enquiry.dateTo);
  const parts = [stay, guestsLabel(enquiry.guestEstimate)];
  if (enquiry.roomsRequired) parts.push(`${enquiry.roomsRequired} rooms`);
  const budget = budgetLabel(enquiry.budgetMin, enquiry.budgetMax);
  if (budget) parts.push(budget);
  if (enquiry.datesFlexible) parts.push("flexible dates");
  return parts.join(", ");
}

/**
 * A site visit's day or a milestone's due date, "31 Jan 2027": a day staff pick in the form, which
 * goes out as midnight UTC (consultancy-admin.form.ts), so it is read as written. Read as a moment,
 * a time zone west of Greenwich would show the day before. Both audiences' screens use it.
 */
export function formatPickedDay(iso: string): string {
  return formatDay(iso, { day: "written" });
}

interface ProposalDates {
  readonly sharedAt: string | null;
  readonly validUntil: string | null;
}

/**
 * A proposal's dates as one data line, "Shared 3 Nov 2026, valid until 20 Nov 2026", or null when
 * the proposal carries neither date.
 */
export function proposalDates(proposal: ProposalDates): string | null {
  const shared = proposal.sharedAt ? `Shared ${formatDay(proposal.sharedAt)}` : null;
  const until = proposal.validUntil ? formatDay(proposal.validUntil) : null;
  if (shared && until) return `${shared}, valid until ${until}`;
  return until ? `Valid until ${until}` : shared;
}
