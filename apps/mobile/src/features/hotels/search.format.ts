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

import { hotelCountLabel, priceRangeAmounts, priceRangeUnit, roomsLabel } from "./hotels.format";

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

/** What a hotel is in figures, as far as it has said: "420 guests, 84 rooms, 5-star". */
export function hotelFacts({ summary, totalRooms, starCategory }: HotelView): string {
  return [
    summary.capacity ? `${figureText(summary.capacity.max)} guests` : null,
    totalRooms === null ? null : roomsLabel(totalRooms),
    starCategory ? starsLabel(starCategory) : null,
  ]
    .filter(Boolean)
    .join(", ");
}

/** "Too small for 260", where its largest venue cannot take everyone; null when it can, or nobody has said. */
export function tooSmall({ capacity }: HotelCardSummary, guests: number | null): string | null {
  return capacity && guests !== null && capacity.max < guests
    ? `Too small for ${figureText(guests)}`
    : null;
}

/** A chip on a hotel's card. */
export interface CardChip {
  readonly label: string;
  readonly tone: StatusTone;
  /** Undefined takes the tone's own icon; null leaves it out. */
  readonly icon?: IconName | null | undefined;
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
export function cardSpoken(hotel: HotelView, guests: number | null, now: Date): string {
  const { summary } = hotel;
  const price = summary.priceRange;
  const amounts = price ? priceRangeAmounts(price) : null;
  return [
    hotelFacts(hotel),
    tooSmall(summary, guests),
    price && amounts
      ? `${formatAmount(amounts.amount)} to ${formatAmount(amounts.amountMax)} ${priceRangeUnit(price.unit)}`
      : "Rates on request",
    rateChip(summary, now)?.label,
  ]
    .filter(Boolean)
    .join(". ");
}

/** What the search is for, after the place on a phone's search field: "19 to 21 Nov, 260 guests". */
export function searchFor(dates: string | null, guests: number | undefined): string {
  return [dates, guests ? `${figureText(guests)} guests` : null].filter(Boolean).join(", ");
}

/** Under the hotel a phone opens on: "13 more in Udaipur", "1 more hotel"; null when it is the only one. */
export function moreLabel(count: number, hasMore: boolean, place: string | null): string | null {
  if (count === 0) return hasMore ? `More ${place ? `in ${place}` : "hotels"}` : null;
  const more = `${count}${hasMore ? "+" : ""} more`;
  if (place) return `${more} in ${place}`;
  return `${more} ${count === 1 && !hasMore ? "hotel" : "hotels"}`;
}
