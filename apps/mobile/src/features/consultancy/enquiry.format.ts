import {
  capitalised,
  clientAmount,
  figureText,
  formatAmount,
  formatDayRange,
  formatShortDay,
  formatShortDayRange,
  type HotelEnquiryClientView,
  type HotelEnquiryEventClientView,
  type Money,
} from "@ampm/core";
import type { FactListItem } from "@ampm/ui";

import type { FactRow } from "@/components/fact-rows";

import { eventLabel, guestsLabel } from "./consultancy.format";

const roomsLabel = (rooms: number): string =>
  `${figureText(rooms)} ${rooms === 1 ? "room" : "rooms"}`;

/** An enquiry under its hotel's name: "12 to 14 February, 300 guests, 80 rooms". */
export function enquiryLine(
  enquiry: Pick<HotelEnquiryClientView, "dateFrom" | "dateTo" | "guestEstimate" | "roomsRequired">,
  now: Date,
): string {
  const { roomsRequired } = enquiry;
  return [
    formatShortDayRange(enquiry.dateFrom, enquiry.dateTo, now),
    guestsLabel(enquiry.guestEstimate),
    roomsRequired ? roomsLabel(roomsRequired) : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/** Under the hotel's name on the enquiry's own page: "19 to 21 November 2027, for 260 guests". */
export function stayLine({
  dateFrom,
  dateTo,
  guestEstimate,
}: Pick<HotelEnquiryClientView, "dateFrom" | "dateTo" | "guestEstimate">): string {
  return `${formatDayRange(dateFrom, dateTo)}, for ${guestsLabel(guestEstimate)}`;
}

/**
 * Where it stands, its first sentence apart from the rest, which is said quieter.
 *
 *   statusSentences("They have your dates. We’re working on the price.").first // "They have your dates."
 */
export function statusSentences(line: string): { readonly first: string; readonly rest: string } {
  const end = line.indexOf(". ");
  if (end < 0) return { first: line, rest: "" };
  return { first: line.slice(0, end + 1), rest: line.slice(end + 2) };
}

/** Whether nothing more will happen to it: booked, or closed one way or another. */
export function isSettled(enquiry: Pick<HotelEnquiryClientView, "status">): boolean {
  return enquiry.status === "confirmed" || enquiry.status === "closed";
}

/** What the client did themself, which is not a message from AMPM. */
const OWN_EVENTS: readonly string[] = ["submitted", "proposal"];

/** The last thing AMPM wrote on an enquiry; the API sends its events newest first. */
export function latestMessage(
  events: readonly HotelEnquiryEventClientView[],
): HotelEnquiryEventClientView | undefined {
  return events.find((event) => event.summary && !OWN_EVENTS.includes(event.eventType));
}

/** Everything that has happened to an enquiry, each beside its day. */
export function enquiryHistory(
  events: readonly HotelEnquiryEventClientView[],
  now: Date,
): readonly FactListItem[] {
  return events.map((event) => {
    const label = formatShortDay(event.occurredAt, now);
    // What changed says more than that something did.
    if (event.eventType === "status_change" && event.summary)
      return { key: event.id, label, title: event.summary };
    const title = eventLabel(event.eventType);
    return { key: event.id, label, title, detail: event.summary ?? undefined };
  });
}

/** The budget the client gave: one amount, a range, or null when they gave none. */
function budgetText(min: Money | null, max: Money | null): string | null {
  const show = (money: Money): string => formatAmount(clientAmount(money.minor, money.currency));
  if (min && max && min.minor !== max.minor) return `${show(min)} to ${show(max)}`;
  const only = max ?? min;
  return only ? show(only) : null;
}

/** What the client asked for, a row for each thing they said. `help` is the services by name. */
export function askedFor(
  enquiry: HotelEnquiryClientView,
  help: readonly string[],
): readonly FactRow[] {
  const { roomsRequired, functionsSummary, notesClient, guestEstimate } = enquiry;
  const nights = formatDayRange(enquiry.dateFrom, enquiry.dateTo);
  const guests = figureText(guestEstimate);
  const budget = budgetText(enquiry.budgetMin, enquiry.budgetMax);
  const rows: readonly (FactRow | null)[] = [
    {
      key: "dates",
      label: "Nights",
      value: enquiry.datesFlexible ? `${nights}, and you can move by a few days` : nights,
    },
    {
      key: "guests",
      label: "Guests",
      value: roomsRequired ? `${guests}, with ${roomsLabel(roomsRequired)}` : guests,
    },
    functionsSummary ? { key: "functions", label: "Functions", value: functionsSummary } : null,
    help.length > 0
      ? { key: "help", label: "Help with", value: capitalised(help.join(", ").toLowerCase()) }
      : null,
    budget ? { key: "budget", label: "Budget", value: budget } : null,
    notesClient ? { key: "note", label: "Your note", value: notesClient } : null,
  ];
  return rows.filter((row) => row !== null);
}
