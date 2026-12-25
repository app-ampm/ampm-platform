import type {
  ClientGuestFunction,
  ClientGuestNumbers,
  ClientHousehold,
  ClientHouseholdReply,
} from "@ampm/core";
import type { IconName, SharePart, StatusTone } from "@ampm/ui";

import { peopleWords, SIDE_WORDS } from "@/features/guests/guests.format";

/* The words of a wedding's guests as its own family reads them (CP-31 to CP-33, D-377). No fetching. */

type People = ClientGuestNumbers["people"];

/**
 * What heads the page: how many come, or that nobody has said so yet.
 *
 * @example
 * guestsHeadline({ invited: 342, coming: 251, notComing: 17, waiting: 74 }); // "251 are coming"
 */
export function guestsHeadline(people: People | undefined): string {
  if (!people || people.invited === 0) return "Your guests";
  if (people.waiting === people.invited) return "Nobody has answered yet";
  if (people.coming === 0) return "Nobody is coming yet";
  return people.coming === 1 ? "1 is coming" : `${people.coming} are coming`;
}

/** Under the bar: "342 people are invited. We’re still waiting to hear from 74." */
export function invitedLine({ invited, waiting }: People): string {
  const asked = invited === 1 ? "1 person is invited" : `${invited} people are invited`;
  return waiting === 0
    ? `${asked}, and everybody has answered.`
    : `${asked}. We’re still waiting to hear from ${waiting}.`;
}

/** Everybody who is invited, by what they said. */
export const replyParts = ({ coming, notComing, waiting }: People): readonly SharePart[] => [
  {
    key: "yes",
    value: coming,
    tone: "highlight",
    label: `${coming} yes`,
    spoken: `${peopleWords(coming)} coming`,
  },
  {
    key: "no",
    value: notComing,
    tone: "quiet",
    label: `${notComing} no`,
    spoken: `${peopleWords(notComing)} not coming`,
  },
  {
    key: "waiting",
    value: waiting,
    tone: "brand",
    label: `${waiting} to reply`,
    spoken: `${peopleWords(waiting)} still to reply`,
  },
];

type Food = Pick<ClientGuestFunction, "veg" | "nonVeg">;

/** "102 veg, 66 non-veg", or the veg alone where there is little room; null while nobody has said what they eat. */
export function foodWords({ veg, nonVeg }: Food, isShort: boolean): string | null {
  if (veg + nonVeg === 0) return null;
  return isShort ? `${veg} veg` : `${veg} veg, ${nonVeg} non-veg`;
}

/** "21 children"; null for none. */
export const childrenWords = (count: number): string | null => {
  if (count === 0) return null;
  return count === 1 ? "1 child" : `${count} children`;
};

/** A function's bar, read out whole. */
export const functionSpoken = (fn: ClientGuestFunction): string =>
  [`${fn.name}: ${peopleWords(fn.coming)} coming`, foodWords(fn, false), childrenWords(fn.children)]
    .filter(Boolean)
    .join(", ");

export interface GuestTile {
  readonly key: string;
  readonly count: number;
  readonly label: string;
}

/**
 * The few numbers under the functions: whose guests those who come are, then the children where the bars have no room
 * for them, or how many households were asked where they have.
 */
export function guestTiles(
  { sides, children, households }: ClientGuestNumbers,
  isWide: boolean,
): readonly GuestTile[] {
  const from = isWide ? "from the " : "";
  const childrenOrHouseholds: GuestTile = isWide
    ? { key: "households", count: households, label: households === 1 ? "household" : "households" }
    : { key: "children", count: children, label: children === 1 ? "child" : "children" };
  return [
    { key: "bride", count: sides.bride, label: `${from}bride’s side` },
    { key: "groom", count: sides.groom, label: `${from}groom’s side` },
    ...(sides.others > 0 ? [{ key: "others", count: sides.others, label: "other guests" }] : []),
    childrenOrHouseholds,
  ];
}

export interface ReplyChip {
  readonly label: string;
  readonly tone: StatusTone;
  readonly icon: IconName;
}

/** What a household, or one person of a function, said. */
export const REPLY_CHIPS: Readonly<Record<ClientHouseholdReply, ReplyChip>> = {
  coming: { label: "Coming", tone: "success", icon: "check" },
  waiting: { label: "Not yet", tone: "warning", icon: "clock" },
  not_coming: { label: "Can’t come", tone: "neutral", icon: "x" },
};

/** Which replies the list shows; `all` for every household. Short, so that the four fit across a phone. */
export type ReplyPick = ClientHouseholdReply | "all";

export const REPLY_PICKS: readonly { readonly value: ReplyPick; readonly label: string }[] = [
  { value: "all", label: "All" },
  { value: "coming", label: "Yes" },
  { value: "waiting", label: "Not yet" },
  { value: "not_coming", label: "No" },
];

/** "Bride’s side, 4 people" */
export const householdLine = ({ side, people }: Pick<ClientHousehold, "side" | "people">): string =>
  `${SIDE_WORDS[side].long}, ${peopleWords(people)}`;

export const householdSpoken = (household: ClientHousehold): string =>
  [household.name, householdLine(household), REPLY_CHIPS[household.reply].label].join(", ");

/** What stands there when the list is empty: nothing like what was typed, or nobody who answered so. */
export function noHouseholds(search: string, reply: ReplyPick): string {
  if (search) return "Nobody by that name is on the list.";
  return reply === "waiting" ? "Everybody has answered." : "No household has said that yet.";
}
