import type { HotelInfoRequestFullView } from "@ampm/core";

/** Handing a form back, whichever way: the hotel uses the link it has, which the server renews (D-280). */
export const HAND_BACK =
  "The hotel can change its answers and send it back, with the link it already has.";

/**
 * Who tells the hotel its form is open again: AMPM's email, or staff when no address is held.
 *
 * @example
 * tellsTheHotel({ recipientEmail: null }); // "We have no email address for the hotel here, so …"
 */
export function tellsTheHotel(request: Pick<HotelInfoRequestFullView, "recipientEmail">): string {
  return request.recipientEmail === null
    ? "We have no email address for the hotel here, so tell them yourself."
    : "We email them to say so.";
}
