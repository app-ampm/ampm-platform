import { formatDayRange, type HotelEnquiryCreateRequest } from "@ampm/core";

type RequestDetails = Omit<HotelEnquiryCreateRequest, "hotelId">;

interface DemoRequest {
  /** The hotels asked about, by name; a hotel gone since is left out. */
  readonly hotels: readonly string[];
  /** The services ticked, by name (CP-07 step 3); empty for the single request, which has none. */
  readonly services: readonly string[];
  readonly details: RequestDetails;
}

/**
 * A demo prospect's hotel request in one paragraph, for the `demo` activity Sales reads on the lead
 * (P-7, D-250): there is no enquiry to open, so everything asked for is written here.
 *
 * @example
 * demoRequestNote({ hotels: ["Lake Pavilion"], services: ["Availability check"], details });
 * // "Lake Pavilion. 14 to 16 Feb 2027 (flexible). 300 guests, 120 rooms. Help with: Availability check."
 */
export function demoRequestNote({ hotels, services, details }: DemoRequest): string {
  const { dateFrom, dateTo, datesFlexible, guestEstimate, roomsRequired } = details;
  const party = [`${guestEstimate} guests`, roomsRequired ? `${roomsRequired} rooms` : null];
  const parts = [
    hotels.join(", "),
    `${formatDayRange(dateFrom, dateTo)}${datesFlexible ? " (flexible)" : ""}`,
    party.filter(Boolean).join(", "),
    details.functionsSummary ? `Functions: ${details.functionsSummary}` : "",
    services.length > 0 ? `Help with: ${services.join(", ")}` : "",
    details.contactPreference ? `Prefers: ${details.contactPreference}` : "",
    details.notesClient ? `Note: ${details.notesClient}` : "",
  ];
  return parts
    .map((part) => part.trim().replace(/\.$/, ""))
    .filter((part) => part !== "")
    .map((part) => `${part}.`)
    .join(" ");
}
