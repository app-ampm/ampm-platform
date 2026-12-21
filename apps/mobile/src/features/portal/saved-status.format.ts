import { formatShortDay, type HotelEnquiryClientView, type HotelEnquiryOutcome } from "@ampm/core";

import type { Badge } from "../consultancy/consultancy.format";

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
const PROPOSAL = { label: "Proposal", tone: "success" } as const;
const ASKED = { label: "Asked hotel", tone: "warning" } as const;

function askedLine(submittedAt: string | null, now: Date): string {
  return submittedAt ? `We asked on ${formatShortDay(submittedAt, now)}.` : "We’re asking them.";
}

/** The line once a proposal is with the client: theirs to read, or what they answered. */
function proposalStatus(enquiry: HotelEnquiryClientView): SavedStatus {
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
  return { chip: PROPOSAL, line: "They have your dates. A proposal is ready." };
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
      return proposalStatus(enquiry);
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

/** "Your hotel", "Your two", "Your three": how the boards head the hotels a client has kept. */
export function yourHotelsTitle(count: number): string {
  if (count === 2) return "Your two";
  if (count === 3) return "Your three";
  return count === 1 ? "Your hotel" : "Your hotels";
}
