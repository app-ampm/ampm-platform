import {
  figureText,
  formatAmount,
  formatDayRange,
  formatShortDay,
  starsLabel,
  type HotelCardSummary,
  type HotelView,
  type WeddingDetailsView,
} from "@ampm/core";
import type { IconName, SelectOption, StatusTone } from "@ampm/ui";

import {
  destinationLabel,
  holdsLabel,
  hotelCountLabel,
  priceRangeAmounts,
  priceRangeUnit,
  roomsLabel,
} from "./hotels.format";

/** The first option of each choice: no place, no number of guests. */
export const ANY = "any";
const GUEST_STEPS = [100, 200, 300, 500, 800] as const;

/** The guest numbers on offer, with the one the client told AMPM among them. */
export function guestOptions(told: number | null): readonly SelectOption<string>[] {
  const steps = new Set<number>([...GUEST_STEPS, ...(told ? [told] : [])]);
  return [
    { value: ANY, label: "Any number" },
    ...[...steps]
      .sort((a, b) => a - b)
      .map((count) => ({ value: String(count), label: `About ${figureText(count)}` })),
  ];
}

/** "Show 14 hotels" once the number is known, else "Show hotels". */
export function showHotelsLabel(found: { count: number; hasMore: boolean } | null): string {
  if (!found || found.count === 0) return "Show hotels";
  return `Show ${hotelCountLabel(found.count, found.hasMore)}`;
}

/** The wedding's dates as the client gave them, or null while they have not. */
export function weddingDates(wedding: WeddingDetailsView | undefined): string | null {
  const from = wedding?.tentativeDateFrom;
  return from ? formatDayRange(from, wedding.tentativeDateTo ?? from) : null;
}

/** A card's line under the name: "Udaipur, 5-star, 84 rooms", or where it is when that is all. */
export function hotelCardLine(hotel: HotelView): string {
  const facts = [
    hotel.starCategory ? starsLabel(hotel.starCategory) : null,
    hotel.totalRooms === null ? null : roomsLabel(hotel.totalRooms),
  ].filter(Boolean);
  return facts.length === 0
    ? destinationLabel(hotel.destination)
    : [hotel.destination.name, ...facts].join(", ");
}

/** A chip on a hotel's card. */
export interface CardChip {
  readonly label: string;
  readonly tone: StatusTone;
  /** Undefined takes the tone's own icon; null leaves it out. */
  readonly icon?: IconName | null | undefined;
}

/**
 * How many guests the hotel takes, against how many are coming: settled with a tick when they fit, gold
 * and in words when they do not, and the plain number while nobody has said how many.
 */
export function holdsChip(summary: HotelCardSummary, guests: number | null): CardChip | null {
  const label = holdsLabel(summary.capacity);
  if (!label || !summary.capacity) return null;
  if (guests === null) return { label, tone: "success", icon: null };
  return summary.capacity.max >= guests
    ? { label, tone: "success" }
    : { label: `${label}, too small for ${figureText(guests)}`, tone: "danger" };
}

/** When AMPM last checked the rate: "Checked 2 Nov", "Old rate, 14 Jun"; null when there is no rate. */
export function rateChip(
  summary: Pick<HotelCardSummary, "ratesFreshness" | "ratesAsOf">,
  now: Date,
): CardChip | null {
  if (summary.ratesFreshness === "on_request") return null;
  const day = summary.ratesAsOf ? formatShortDay(summary.ratesAsOf, now) : null;
  if (summary.ratesFreshness === "stale")
    return { label: day ? `Old rate, ${day}` : "Old rate", tone: "neutral" };
  return { label: day ? `Checked ${day}` : "Checked", tone: "neutral", icon: null };
}

/**
 * A card's price, rate and size as one spoken line: the whole card is one button, which hides what is
 * inside it from a screen reader, so its name carries the same facts (WCAG 1.3.1).
 */
export function cardSpoken(summary: HotelCardSummary, guests: number | null, now: Date): string {
  const price = summary.priceRange;
  const amounts = price ? priceRangeAmounts(price) : null;
  return [
    price && amounts
      ? `${formatAmount(amounts.amount)} to ${formatAmount(amounts.amountMax)} ${priceRangeUnit(price.unit)}`
      : "Rates on request",
    rateChip(summary, now)?.label,
    holdsChip(summary, guests)?.label,
  ]
    .filter(Boolean)
    .join(". ");
}

/** What the search found, under its title on a phone: "12 to 14 Feb 2027, 300 guests, 14 hotels". */
export function foundLine({
  dates,
  guests,
  count,
}: {
  readonly dates: string | null;
  readonly guests: number | undefined;
  readonly count: string | null;
}): string {
  return [dates, guests ? `${figureText(guests)} guests` : null, count].filter(Boolean).join(", ");
}
