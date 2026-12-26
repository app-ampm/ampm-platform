import {
  indiaDay,
  type Guest,
  type GuestNeeds,
  type Household,
  type HouseholdRooms,
  type Journey,
} from "@ampm/core";
import type { Href } from "expo-router";

import { roomWords } from "@/features/arrivals/arrivals.format";
import {
  foodWords,
  guestName,
  householdSubtitle,
  peopleWords,
  SIDE_WORDS,
} from "@/features/guests/guests.format";

import type { FoundHome } from "./found-homes";

/* What the page to find a guest says (TW-50, D-391). Pure words, no fetching. */

export const findGuestHref = (projectId?: string): Href => ({
  pathname: "/guests/find",
  params: projectId ? { wedding: projectId } : {},
});

/** "Bride’s side, 4 people". */
export const foundLine = ({ household }: FoundHome): string =>
  `${SIDE_WORDS[household.side].long}, ${peopleWords(household.guests)}`;

/** One household that was found, as a screen reader says it. */
export const foundSummary = (home: FoundHome): string =>
  [home.household.name, foundLine(home), home.names.join(", ")].join(". ");

/**
 * Under a household's name, what is asked for first: "Rooms 213 and 214, bride’s side"; how many they are while they have
 * no room, or for whoever may not read it.
 */
export function homeStanding(household: Household, rooms: HouseholdRooms | undefined): string {
  const said = roomWords(
    (rooms?.rooms ?? []).map(({ number, category }) => ({ number, kind: category.name })),
  );
  if (said === null) return householdSubtitle(household);
  return `${said}, ${SIDE_WORDS[household.side].long.toLowerCase()}`;
}

/** What the kitchen has to know of somebody at once: what they eat, and whether that was ever asked. */
export const eatsWords = (guest: Guest): string => foodWords(guest) ?? "Food not asked";

/**
 * Whom of a household to ring: the first adult who has a number, the main contact first; null when nobody has one.
 *
 * @example
 * whomToRing(household.guests); // { name: "Rohan Kapoor", phone: "+919829011102" }
 */
export function whomToRing(
  guests: readonly Guest[],
): { readonly name: string; readonly phone: string } | null {
  const first = [...guests].sort((one, other) => Number(other.isPrimary) - Number(one.isPrimary));
  for (const guest of first) {
    const phone = guest.phone ?? guest.whatsappNumber;
    if (guest.ageBand === "adult" && phone !== null) return { name: guestName(guest), phone };
  }
  return null;
}

/** What one of them needs, of what the household told. */
export const needsOf = (
  { id }: Pick<Guest, "id">,
  told: readonly GuestNeeds[] | undefined,
): GuestNeeds | undefined => told?.find(({ guestId }) => guestId === id);

/** The journeys whose people may be said to be here now: those of today and of the days before. */
export const toMarkHere = (journeys: readonly Journey[], now: Date): readonly Journey[] =>
  journeys.filter(
    ({ direction, arrivedAt, date }) =>
      direction === "arrival" && arrivedAt === null && date <= indiaDay(now),
  );
