import { formatPhone, type LeadEnquiryRequest } from "@ampm/core";

/*
 * The contact page's request in plain terms: which form a link opens, and how AMPM will reach the
 * visitor once the request is in (PUB-06, PUB-09). Pure, so the page and its tests share it.
 */

/** `/contact?type=demo` (every "Free demo" on the site) opens the form on the demo request. */
export function isDemoRequest(type: string | string[] | undefined): boolean {
  return Array.isArray(type) ? type.includes("demo") : type === "demo";
}

/** What a link to the contact page may write into the form: the wedding, never the person (it stands in the address). */
export const ENQUIRY_PARAMS = ["destination", "guests", "from", "to"] as const;

/** One value of the page's address, or "" when it isn't there. */
function firstOf(value: string | string[] | undefined): string {
  return ((Array.isArray(value) ? value[0] : value) ?? "").trim();
}

/** The most guests the enquiry takes (`guestEstimate` in @ampm/core's lead schema). */
const GUESTS_DIGITS = 5;

/**
 * `/contact?guests=300` writes the number into the form; anything but a plain number leaves it blank.
 *
 *   guestsFromQuery("300"); // "300"
 */
export function guestsFromQuery(value: string | string[] | undefined): string {
  const typed = firstOf(value);
  return new RegExp(`^\\d{1,${GUESTS_DIGITS}}$`).test(typed) ? typed : "";
}

/**
 * `/contact?from=2027-02-12` writes the day into the form; anything but a day of the calendar leaves it blank.
 *
 *   dayFromQuery("2027-02-12"); // "2027-02-12"
 */
export function dayFromQuery(value: string | string[] | undefined): string {
  const typed = firstOf(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(typed) && !Number.isNaN(Date.parse(typed)) ? typed : "";
}

/** The longest destination the enquiry takes (`destinationText` in @ampm/core's lead schema). */
const DESTINATION_MAX = 255;

/**
 * `/contact?destination=Udaipur` (a destination page's "Plan Udaipur with AMPM") writes the place into the
 * form; anything else leaves it blank. Trimmed and cut to what the enquiry accepts.
 *
 *   destinationFromQuery("Udaipur"); // "Udaipur"
 */
export function destinationFromQuery(value: string | string[] | undefined): string {
  return firstOf(value).slice(0, DESTINATION_MAX);
}

/** What the confirmation needs from the request the form sent: never more than the visitor typed. */
export type ReceivedRequest = Pick<
  LeadEnquiryRequest,
  "email" | "phone" | "contactPreference" | "requestedDemo"
>;

export type ReachChannel = "call" | "whatsapp" | "email";

/** The channel AMPM will use and the address on it, as the confirmation prints it. */
export interface Reach {
  readonly channel: ReachChannel;
  readonly address: string;
}

/**
 * How AMPM will reach the visitor (W7): the way they chose when they gave its address, otherwise a
 * call on their mobile, otherwise their email.
 *
 *   reachOf({ email: "rhea@example.com", phone: "+919876543210", contactPreference: "whatsapp" })
 *   // { channel: "whatsapp", address: "+91 98765 43210" }
 */
export function reachOf({ email, phone, contactPreference }: ReceivedRequest): Reach {
  if (!phone || contactPreference === "email") return { channel: "email", address: email };
  const channel = contactPreference === "whatsapp" ? "whatsapp" : "call";
  return { channel, address: formatPhone(phone) };
}
