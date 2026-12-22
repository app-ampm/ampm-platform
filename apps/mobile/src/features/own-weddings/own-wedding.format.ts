import {
  capitalised,
  countWord,
  dayOfWeek,
  formatDayRange,
  indiaDay,
  listInWords,
  shortDayOfWeek,
  spokenTime,
  type ClientFamilyMember,
  type ClientFunction,
  type ClientTeamMember,
  type ClientTeamWork,
  type ClientWeddingView,
} from "@ampm/core";
import type { Href } from "expo-router";

import { representativeRole } from "@/features/weddings/wedding-people.format";

/*
 * The words of a wedding as its own family reads it (CP-20, CP-21, D-315): how far off it is, where, what
 * each of AMPM's people does. Times are as a family says them ("7:30 pm"). No fetching.
 */

const DAY_MS = 86_400_000;

/** Whole days from one YYYY-MM-DD day to another. */
const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

type Dates = Pick<ClientWeddingView, "dateFrom" | "dateTo">;

/** The family's page of one of their weddings (CP-21). */
export const ownWeddingHref = (projectId: string): Href => ({
  pathname: "/portal/wedding",
  params: { wedding: projectId },
});

/** The wedding the home and the tab open on: the first that is not finished, or else the first. */
export const mainWedding = (
  weddings: readonly ClientWeddingView[],
): ClientWeddingView | undefined =>
  weddings.find(({ status }) => status !== "closed") ?? weddings[0];

/** What the moon over the palace says. */
export interface Countdown {
  /** "98", or "Today" while it is on. */
  readonly big: string;
  readonly isWord: boolean;
  /** "days to go", "is day 2 of 3". */
  readonly line: string;
}

/**
 * How many days are left, by India's calendar; the day of the wedding once it has begun. Null when nothing
 * is counted: after it, and while it is on hold, when the days may move.
 *
 * @example
 * countdown(wedding, new Date()); // { big: "98", isWord: false, line: "days to go" }
 */
export function countdown(
  { status, dateFrom, dateTo }: Dates & Pick<ClientWeddingView, "status">,
  now: Date,
): Countdown | null {
  const today = indiaDay(now);
  if (status === "on_hold" || status === "closed" || today > dateTo) return null;
  if (today < dateFrom) {
    const days = daysBetween(today, dateFrom);
    return { big: String(days), isWord: false, line: days === 1 ? "day to go" : "days to go" };
  }
  const length = daysBetween(dateFrom, dateTo) + 1;
  const day = daysBetween(dateFrom, today) + 1;
  return {
    big: "Today",
    isWord: true,
    line: length === 1 ? "is the day" : `is day ${day} of ${length}`,
  };
}

/** "12–14 Feb 2027", and that it is not fixed while it may still move. */
export function weddingDates({
  dateFrom,
  dateTo,
  datesTentative,
}: Dates & Pick<ClientWeddingView, "datesTentative">): string {
  const days = formatDayRange(dateFrom, dateTo);
  return datesTentative ? `${days}, not fixed yet` : days;
}

type Place = Pick<ClientWeddingView, "destination" | "primaryHotel">;

/** "Raj Niwas Palace, Udaipur"; the place once where the hotel's own name has it. Null while neither is known. */
export function weddingPlace({ destination, primaryHotel }: Place): string | null {
  const hotel = primaryHotel?.name ?? null;
  const place = destination?.name ?? null;
  if (hotel && place && hotel.toLowerCase().includes(place.toLowerCase())) return hotel;
  return [hotel, place].filter(Boolean).join(", ") || null;
}

/** "Three days in Udaipur"; the wedding's name while no place is chosen. */
export function weddingTitle({ name, destination, dateFrom, dateTo }: ClientWeddingView): string {
  if (!destination) return name;
  const days = daysBetween(dateFrom, dateTo) + 1;
  const count = days === 1 ? "one day" : `${countWord(days)} days`;
  return capitalised(`${count} in ${destination.name}`);
}

/** Under it: "Raj Niwas Palace, 12–14 Feb 2027." */
export function weddingSubtitle(wedding: ClientWeddingView): string {
  const where = wedding.primaryHotel?.name;
  const dates = weddingDates(wedding);
  return `${where ? `${where}, ` : ""}${dates}.`;
}

/** "Fri 12 Feb, 4 pm": when a function is, on its card. */
export function functionWhen({
  functionDate,
  startTime,
}: Pick<ClientFunction, "functionDate" | "startTime">): string {
  const day = shortDayOfWeek(functionDate);
  return startTime === null ? `${day}, time to come` : `${day}, ${spokenTime(startTime)}`;
}

/** What a screen reader hears for one: "Sangeet, Saturday 13 February, 7:30 pm, Lakeside Lawn". */
export function functionSpoken({ name, functionDate, startTime, venue }: ClientFunction): string {
  const time = startTime === null ? "time to come" : spokenTime(startTime);
  return [name, dayOfWeek(functionDate), time, venue?.name].filter(Boolean).join(", ");
}

/** The functions still to happen: a cancelled one has no place among them. */
export const standingFunctions = (
  functions: readonly ClientFunction[],
): readonly ClientFunction[] => functions.filter(({ status }) => status !== "cancelled");

const WORK: Readonly<Record<ClientTeamWork, string>> = {
  planning: "planning",
  design: "design",
  vendors: "vendors",
  guests: "guests",
  travel: "rooms and cars",
  hotels: "hotels",
  plan: "your plan",
  payments: "payments",
};

/**
 * What one of AMPM's people does, as the family is told it: "Runs your wedding", "Design", "Guests, rooms
 * and cars".
 */
export function teamWork({ isLead, works }: Pick<ClientTeamMember, "isLead" | "works">): string {
  if (isLead) return "Runs your wedding";
  if (works.length === 0) return "On your wedding’s team";
  return capitalised(listInWords(works.map((work) => WORK[work])));
}

const firstWord = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/** "Ritu", "Ritu and Ishaan", "Ritu, Ishaan and 3 more": who to say is on it, whoever runs it first. */
export function teamNames(team: readonly Pick<ClientTeamMember, "name">[]): string {
  const names = team.map(({ name }) => firstWord(name));
  const rest = names.length - 2;
  return listInWords(rest > 0 ? [...names.slice(0, 2), `${rest} more`] : names);
}

/** Who one of the family is to the couple, and that they decide: "Father of the bride, has the final say". */
export function familyRole({
  relation,
  represents,
  isDecisionMaker,
}: Pick<ClientFamilyMember, "relation" | "represents" | "isDecisionMaker">): string {
  const who = representativeRole({ relation, clientSide: represents?.side ?? null });
  return isDecisionMaker ? `${who}, has the final say` : who;
}
