import {
  shortDayOfWeek,
  type ComingGuestNeeds,
  type DietaryPreference,
  type FunctionHeadcount,
  type GuestHeadcount,
} from "@ampm/core";
import type { Href } from "expo-router";

import { FOOD_WORDS, guestName, householdsWords, peopleWords } from "./guests.format";

/* The words and the sums of the headcount page (TW-52, Admin-Attendance, D-359). No fetching. */

/** One line of a function's card. */
export interface PlateRow {
  readonly key: string;
  readonly label: string;
  readonly guests: number;
}

/** What a cook makes a veg plate for: a Jain and a vegan guest are among them, and said again below. */
const VEG_PLATES: readonly (DietaryPreference | null)[] = ["veg", "jain", "vegan"];

/**
 * What those who come will eat, as a kitchen counts plates: the veg ones whole, then who among them needs more care.
 * Veg, non-veg and children always; the others only when there are any.
 *
 * @example
 * plateRows({ diets: [{ diet: "veg", guests: 9 }, { diet: "jain", guests: 2 }], children: 1, infants: 0 });
 * // Veg 11, Non-veg 0, Jain, in veg 2, Children 1
 */
export function plateRows({
  diets,
  children,
  infants,
}: Pick<FunctionHeadcount, "diets" | "children" | "infants">): PlateRow[] {
  const eating = (wanted: readonly (DietaryPreference | null)[]): number =>
    diets.filter(({ diet }) => wanted.includes(diet)).reduce((sum, { guests }) => sum + guests, 0);
  const always: PlateRow[] = [
    { key: "veg", label: FOOD_WORDS.veg, guests: eating(VEG_PLATES) },
    { key: "non_veg", label: FOOD_WORDS.non_veg, guests: eating(["non_veg"]) },
  ];
  const some: PlateRow[] = [
    { key: "jain", label: "Jain, in veg", guests: eating(["jain"]) },
    { key: "vegan", label: "Vegan, in veg", guests: eating(["vegan"]) },
    { key: "eggetarian", label: FOOD_WORDS.eggetarian, guests: eating(["eggetarian"]) },
    { key: "other", label: FOOD_WORDS.other, guests: eating(["other"]) },
    { key: "unknown", label: "Food not asked", guests: eating([null]) },
  ];
  return [
    ...always,
    ...some.filter(({ guests }) => guests > 0),
    { key: "children", label: "Children", guests: children },
    ...(infants > 0 ? [{ key: "infants", label: "Infants", guests: infants }] : []),
  ];
}

/** "Fri 12 Feb, 16:00", or the day alone while the function has no time. */
export const functionWhenWords = ({
  date,
  startTime,
}: Pick<FunctionHeadcount, "date" | "startTime">): string =>
  [shortDayOfWeek(date), startTime].filter(Boolean).join(", ");

/** Those who are not coming, or have not said: "12 can’t come, 2 maybe, 30 to answer"; null when all are coming. */
export function restWords({
  notComing,
  maybe,
  noReply,
}: Pick<FunctionHeadcount, "notComing" | "maybe" | "noReply">): string | null {
  const parts = [
    notComing > 0 ? `${notComing} can’t come` : null,
    maybe > 0 ? `${maybe} maybe` : null,
    noReply > 0 ? `${noReply} to answer` : null,
  ];
  return parts.filter(Boolean).join(", ") || null;
}

/** What a function's card says when it is read aloud. */
export const headcountSpoken = (fn: FunctionHeadcount): string =>
  [
    fn.name,
    functionWhenWords(fn),
    `${peopleWords(fn.coming)} coming`,
    restWords(fn),
    ...plateRows(fn).map(({ label, guests }) => `${label}: ${guests}`),
  ]
    .filter(Boolean)
    .join(". ");

/**
 * Where a wedding's replies stand, in one line.
 *
 * @example
 * repliesWords({ people: { invited: 40, coming: 22, waiting: 9 }, households: { invited: 12, waiting: 3 } });
 * // "22 of 40 people coming, 3 households to answer"
 */
export function repliesWords({
  people,
  households,
}: Pick<GuestHeadcount, "people" | "households">) {
  if (people.invited === 0) return "Nobody is asked to a function yet";
  const waiting =
    households.waiting === 0
      ? "everybody has answered"
      : `${householdsWords(households.waiting)} to answer`;
  return `${people.coming} of ${peopleWords(people.invited)} coming, ${waiting}`;
}

/** The functions a guest comes to, by name, in the order of the days: "Haldi, Sangeet". */
export const comingToWords = (
  { comingTo }: Pick<ComingGuestNeeds, "comingTo">,
  functions: readonly Pick<FunctionHeadcount, "id" | "name">[],
): string =>
  functions
    .filter(({ id }) => comingTo.includes(id))
    .map(({ name }) => name)
    .join(", ");

/** "Meera Kapoor, Kapoor family"; the household alone is not said twice. */
export const needsWhoWords = (guest: ComingGuestNeeds): string =>
  `${guestName(guest)}, ${guest.household.name}`;

export const headcountHref = (projectId?: string): Href =>
  projectId
    ? { pathname: "/guests/headcount", params: { wedding: projectId } }
    : "/guests/headcount";
