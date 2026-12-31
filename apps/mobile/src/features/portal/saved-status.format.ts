import { formatNearDay, type HotelEnquiryClientView, type HotelEnquiryOutcome } from "@ampm/core";

import type { Badge } from "../consultancy/consultancy.format";
import { endedLine } from "../consultancy/proposal.format";
import { isAnswerDue } from "./next-step";

/** Where a saved hotel stands with the client's dates: a chip, and the same in a sentence. */
export interface SavedStatus {
  readonly chip: Badge;
  readonly line: string;
}

const NOT_ASKED: SavedStatus = {
  chip: { label: "Saved", tone: "info" },
  line: "Saved. We haven’t asked yet.",
};

const CLOSED: Readonly<Record<HotelEnquiryOutcome, SavedStatus>> = {
  booked: { chip: { label: "Booked", tone: "success" }, line: "Booked for your dates." },
  declined: { chip: { label: "Closed", tone: "neutral" }, line: "You turned this one down." },
  no_availability: {
    chip: { label: "Not free", tone: "neutral" },
    line: "They aren’t free on your dates.",
  },
  withdrawn: { chip: { label: "Closed", tone: "neutral" }, line: "You took this enquiry back." },
};

const AVAILABLE = { label: "Available", tone: "success" } as const;
/** Gold, for what needs the client; a green tick would say that it is done. */
const PROPOSAL = { label: "Proposal", tone: "danger", icon: "alert-circle" } as const;
const ASKED = { label: "Asked hotel", tone: "warning" } as const;

/** A proposal that waited for an answer their plan no longer lets them give: theirs to read, not gold. */
export const PROPOSAL_TO_READ: SavedStatus = {
  chip: { label: "Proposal", tone: "info" },
  line: "They have your dates. Their proposal is here to read.",
};

function askedLine(submittedAt: string | null, now: Date): string {
  const checking = "The hotel is checking your dates.";
  return submittedAt ? `${checking} We asked on ${formatNearDay(submittedAt, now)}.` : checking;
}

/** The day to answer by, "5 January", held together where the line breaks. */
const answerDay = (answerBy: string, now: Date): string =>
  formatNearDay(answerBy, now, { day: "written" }).replaceAll(" ", "\u00A0");

/**
 * What to say of an enquiry that needs the client's answer; null where none is due, be it answered, with
 * the hotel, or past its last day.
 *
 *   answerDue(enquiry, new Date()) // "Needs your answer by 5 January"
 */
export function answerDue(enquiry: HotelEnquiryClientView, now: Date): string | null {
  if (!isAnswerDue(enquiry, now)) return null;
  const { answerBy } = enquiry;
  return answerBy ? `Needs your answer by ${answerDay(answerBy, now)}` : "Needs your answer";
}

/**
 * The same in the two words a row has room for, in gold at its end; null where no answer is due.
 *
 *   dueWords(enquiry, new Date()) // "By 5 January"
 */
export function dueWords(enquiry: HotelEnquiryClientView, now: Date): string | null {
  if (!isAnswerDue(enquiry, now)) return null;
  const { answerBy } = enquiry;
  return answerBy ? `By ${answerDay(answerBy, now)}` : "Needs your answer";
}

/** A proposal nobody has answered: the day to decide by, or that the day is over (D-282). */
function waitingStatus({ answerBy }: HotelEnquiryClientView, now: Date): SavedStatus {
  const ended = endedLine({ status: "shared", validUntil: answerBy }, now);
  if (ended) return { chip: { label: "Expired", tone: "neutral" }, line: ended };
  const next = answerBy
    ? `Read the proposal and decide by ${answerDay(answerBy, now)}.`
    : "A proposal is ready.";
  return { chip: PROPOSAL, line: `They have your dates. ${next}` };
}

/** The line once a proposal is with the client: theirs to read, or what they answered. */
function proposalStatus(enquiry: HotelEnquiryClientView, now: Date): SavedStatus {
  if (enquiry.proposalAnswer === "accepted")
    return {
      chip: { label: "Accepted", tone: "success" },
      line: "You said yes. We’re booking it.",
    };
  if (enquiry.proposalAnswer === "revision_requested")
    return {
      chip: { label: "Changes asked", tone: "warning" },
      line: "We’re asking for your changes.",
    };
  if (enquiry.proposalAnswer === "declined") return CLOSED.declined;
  return waitingStatus(enquiry, now);
}

/**
 * What the client's home says about one saved hotel, from their enquiry to it (none: not asked yet).
 *
 *   savedStatus(enquiry, new Date()).chip // { label: "Asked hotel", tone: "warning" }
 */
export function savedStatus(enquiry: HotelEnquiryClientView | undefined, now: Date): SavedStatus {
  if (!enquiry) return NOT_ASKED;
  switch (enquiry.status) {
    case "draft":
      return { chip: { label: "Not sent", tone: "neutral" }, line: "Your enquiry isn’t sent yet." };
    case "submitted":
      return { chip: ASKED, line: "We have your enquiry. The hotel is next." };
    case "awaiting_hotel":
      return { chip: ASKED, line: askedLine(enquiry.submittedAt, now) };
    case "response_received":
      return { chip: AVAILABLE, line: "They have your dates." };
    case "negotiating":
      return { chip: AVAILABLE, line: "They have your dates. We’re working on the price." };
    case "visit_scheduled":
      return { chip: AVAILABLE, line: "They have your dates. Your visit is booked." };
    case "proposal_received":
      return { chip: AVAILABLE, line: "They have your dates. We’re writing up their proposal." };
    case "client_decision":
      return proposalStatus(enquiry, now);
    case "confirmed":
      return CLOSED.booked;
    case "closed":
      return enquiry.outcome ? CLOSED[enquiry.outcome] : CLOSED.withdrawn;
  }
}

/** The client's latest enquiry to each hotel, by the hotel's id. */
export function latestByHotel(
  enquiries: readonly HotelEnquiryClientView[],
): ReadonlyMap<string, HotelEnquiryClientView> {
  const latest = new Map<string, HotelEnquiryClientView>();
  for (const enquiry of enquiries) {
    const known = latest.get(enquiry.hotelId);
    if (!known || known.createdAt < enquiry.createdAt) latest.set(enquiry.hotelId, enquiry);
  }
  return latest;
}
