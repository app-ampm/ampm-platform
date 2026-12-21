import type { HotelEnquiryClientView, SavedHotelView } from "@ampm/core";

/** The one thing worth doing next, for the home's gold card. */
export type NextStep =
  | {
      readonly kind: "proposal";
      readonly enquiry: HotelEnquiryClientView;
      /** The hotel's name when it is one the client kept. */
      readonly hotelName: string | null;
    }
  | { readonly kind: "ask"; readonly hotelIds: readonly string[] }
  | { readonly kind: "save" };

/**
 * Whether a proposal waits for the client to answer it. "Proposal received" is not that yet: the hotel has
 * sent AMPM its price, and AMPM has still to share it.
 */
export const isWaitingOnClient = (enquiry: HotelEnquiryClientView): boolean =>
  enquiry.status === "client_decision" && enquiry.proposalAnswer === null;

/**
 * What the client can do now, the most pressing first: read a proposal that waits for their answer, ask
 * AMPM about the saved hotels nobody has asked yet, or save a hotel to begin with. Null when AMPM or the
 * hotel has the next move.
 *
 *   nextStep(saved, enquiries, true) // { kind: "proposal", enquiry, hotelName: "Raj Niwas Palace" }
 */
export function nextStep(
  saved: readonly SavedHotelView[],
  enquiries: readonly HotelEnquiryClientView[],
  canAsk: boolean,
): NextStep | null {
  const waiting = enquiries.find(isWaitingOnClient);
  if (waiting) {
    const entry = saved.find(({ hotel }) => hotel.id === waiting.hotelId);
    return { kind: "proposal", enquiry: waiting, hotelName: entry?.hotel.name ?? null };
  }
  if (saved.length === 0) return { kind: "save" };
  const asked = new Set(enquiries.map((enquiry) => enquiry.hotelId));
  const hotelIds = saved.map(({ hotel }) => hotel.id).filter((id) => !asked.has(id));
  return canAsk && hotelIds.length > 0 ? { kind: "ask", hotelIds } : null;
}
