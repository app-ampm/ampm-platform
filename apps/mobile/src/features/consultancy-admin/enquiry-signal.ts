import {
  formatDayRange,
  HOTEL_ENQUIRY_WAITING_ON_AMPM,
  hotelEnquiryStageOf,
  type HotelEnquiryStaffView,
} from "@ampm/core";

import { guestsLabel, type Badge } from "../consultancy/consultancy.format";
import {
  enquiryClientTitle,
  holderSpoken,
  proposalTag,
  staffEnquiryBadge,
} from "./consultancy-admin.format";

/*
 * Where an enquiry stands in one line, for its card in the queue and the chip on its page: what waits on
 * AMPM and for how long, else what it waits for. Pure; the clock is passed in.
 */

export interface EnquirySignal {
  readonly text: string;
  /** Whether it waits on AMPM now: said in the accent behind a clock. */
  readonly isOurs: boolean;
}

type Enquiry = Pick<
  HotelEnquiryStaffView,
  "status" | "latestProposal" | "submittedAt" | "createdAt"
>;

const HOUR_MS = 3_600_000;

/**
 * How long the client has waited since they sent it: "Waiting 5 h", "Waiting 26 h", "Waiting 3 days".
 * AMPM keeps no deadline for an answer, so nothing here says "late".
 */
export function waitingText(since: string, now: number): string {
  const hours = Math.floor((now - Date.parse(since)) / HOUR_MS);
  if (hours < 1) return "Just came in";
  return hours < 48 ? `Waiting ${hours} h` : `Waiting ${Math.floor(hours / 24)} days`;
}

/**
 * The one line under an enquiry in the queue.
 *
 *   enquirySignal(enquiry, Date.now()) // { text: "Waiting 3 days", isOurs: true }
 */
export function enquirySignal(enquiry: Enquiry, now: number): EnquirySignal {
  const { status, latestProposal } = enquiry;
  if (status === "submitted") {
    return { text: waitingText(enquiry.submittedAt ?? enquiry.createdAt, now), isOurs: true };
  }
  if (status === "response_received") return { text: "The hotel has answered", isOurs: true };
  const stage = hotelEnquiryStageOf(status);
  if (stage === "closed" || stage === "confirmed" || latestProposal === null) {
    return { text: staffEnquiryBadge[status].label, isOurs: false };
  }
  return {
    text: proposalTag(latestProposal)?.label ?? staffEnquiryBadge[status].label,
    isOurs: latestProposal.status === "revision_requested",
  };
}

/** Whether AMPM acts next, as the dashboard counts it (D-233). */
export function isWaitingOnAmpm({ status }: Pick<HotelEnquiryStaffView, "status">): boolean {
  return HOTEL_ENQUIRY_WAITING_ON_AMPM.includes(status);
}

/** The chip on the enquiry's page: gold while it waits on AMPM, else the status as the team says it. */
export function enquiryChip(enquiry: Enquiry, now: number): Badge {
  if (!isWaitingOnAmpm(enquiry)) return staffEnquiryBadge[enquiry.status];
  return { label: enquirySignal(enquiry, now).text, tone: "danger" };
}

type Stay = Pick<HotelEnquiryStaffView, "dateFrom" | "dateTo" | "guestEstimate">;

/** The stay in the queue and under the hotel's name: "12 to 14 Feb 2027, 300 guests". */
export function stayLine({ dateFrom, dateTo, guestEstimate }: Stay): string {
  return `${formatDayRange(dateFrom, dateTo)}, ${guestsLabel(guestEstimate)}`;
}

/** What a queue card says to a screen reader: one button, so its label carries all that it shows. */
export function queueCardLabel(enquiry: HotelEnquiryStaffView, now: number): string {
  const parts = [
    enquiry.hotelName ?? "Hotel enquiry",
    enquiryClientTitle(enquiry),
    stayLine(enquiry),
    staffEnquiryBadge[enquiry.status].label,
    enquirySignal(enquiry, now).text,
    proposalTag(enquiry.latestProposal)?.label,
    holderSpoken(enquiry),
  ];
  // The line and the status are often the same words; nobody needs them twice.
  return [...new Set(parts.filter(Boolean))].join(", ");
}
