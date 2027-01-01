import {
  listInWords,
  type ClientGuestFunction,
  type ClientGuestNumbers,
  type ClientHousehold,
  type ClientHouseholdDetail,
  type ClientHouseholdReply,
} from "@ampm/core";

import { householdsWords, peopleWords, SIDE_WORDS } from "@/features/guests/guests.format";

import type { StatusMarkProps } from "@/components/status-mark";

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

/** Under the title: "342 people are invited. We’re still waiting to hear from 74." */
export function invitedLine({ invited, waiting }: People): string {
  const asked = invited === 1 ? "1 person is invited" : `${invited} people are invited`;
  return waiting === 0
    ? `${asked}, and everybody has answered.`
    : `${asked}. We’re still waiting to hear from ${waiting}.`;
}

/** One answer, among everybody who is invited. */
export interface ReplyPart {
  readonly key: "yes" | "no" | "waiting";
  readonly count: number;
  /** After the figure: "not coming". */
  readonly words: string;
  readonly spoken: string;
}

/** Everybody who is invited, by what they said; an answer nobody gave is left out. */
export const replyParts = ({ coming, notComing, waiting }: People): readonly ReplyPart[] =>
  (
    [
      { key: "yes", count: coming, words: "coming", spoken: `${peopleWords(coming)} coming` },
      {
        key: "no",
        count: notComing,
        words: "not coming",
        spoken: `${peopleWords(notComing)} not coming`,
      },
      {
        key: "waiting",
        count: waiting,
        words: "to reply",
        spoken: `${peopleWords(waiting)} still to reply`,
      },
    ] as const
  ).filter(({ count }) => count > 0);

/** "17 of them are children"; null for none. */
export const childrenAmong = (count: number): string | null => {
  if (count === 0) return null;
  return count === 1 ? "1 of them is a child" : `${count} of them are children`;
};

/**
 * Whose guests those who come are, and how many of them are children; null while nobody comes.
 *
 * @example
 * comingFrom(numbers); // "142 from the bride’s side, 109 from the groom’s side. 24 of them are children."
 */
export function comingFrom({
  sides,
  children,
}: Pick<ClientGuestNumbers, "sides" | "children">): string | null {
  const from = [
    sides.bride > 0 ? `${sides.bride} from the bride’s side` : null,
    sides.groom > 0 ? `${sides.groom} from the groom’s side` : null,
    sides.others > 0 ? `${sides.others} from both or neither` : null,
  ].filter(Boolean);
  if (from.length === 0) return null;
  return [from.join(", "), childrenAmong(children)]
    .filter(Boolean)
    .map((words) => `${words}.`)
    .join(" ");
}

/** "We asked 118 households." */
export const askedLine = ({ households }: Pick<ClientGuestNumbers, "households">): string =>
  `We asked ${householdsWords(households)}.`;

/** "102 veg, 66 non-veg"; null while nobody has said what they eat. */
export const foodWords = ({ veg, nonVeg }: Pick<ClientGuestFunction, "veg" | "nonVeg">) =>
  veg + nonVeg === 0 ? null : `${veg} veg, ${nonVeg} non-veg`;

/** "21 children"; null for none. */
export const childrenWords = (count: number): string | null => {
  if (count === 0) return null;
  return count === 1 ? "1 child" : `${count} children`;
};

/** Under a function's bar: "102 veg, 66 non-veg. 21 are children"; null while there is nothing to say of them. */
export function functionLine(fn: ClientGuestFunction): string | null {
  const small = fn.children === 1 ? "1 is a child" : `${fn.children} are children`;
  return [foodWords(fn), fn.children === 0 ? null : small].filter(Boolean).join(". ") || null;
}

/** A function's bar, read out whole. */
export const functionSpoken = (fn: ClientGuestFunction): string =>
  [`${fn.name}: ${peopleWords(fn.coming)} coming`, foodWords(fn), childrenWords(fn.children)]
    .filter(Boolean)
    .join(", ");

type Standing = Readonly<Record<ClientHouseholdReply, StatusMarkProps>>;

/** What a household said. */
export const REPLY_CHIPS: Standing = {
  coming: { label: "Coming", tone: "success" },
  waiting: { label: "Not yet", tone: "danger" },
  not_coming: { label: "Can’t come", tone: "neutral" },
};

/** What one of them said of one function, under its name. */
export const ANSWER_WORDS: Standing = {
  coming: { label: "Yes", tone: "success" },
  waiting: { label: "Not yet", tone: "danger" },
  not_coming: { label: "No", tone: "neutral" },
};

type Answers = ClientHouseholdDetail["guests"][number]["answers"];

/** What they said of it; undefined where they are not asked to it. */
export const answerIn = (answers: Answers, functionId: string): ClientHouseholdReply | undefined =>
  answers.find(({ id }) => id === functionId)?.reply;

/**
 * What somebody said of every function they are asked to.
 *
 * @example
 * answersLine(aarav.answers); // "Coming to Haldi, Sangeet and Wedding. Can’t come to Mehendi"
 */
export function answersLine(answers: Answers): string {
  const said = (reply: ClientHouseholdReply, words: string): string | null => {
    const names = answers.filter((answer) => answer.reply === reply).map(({ name }) => name);
    return names.length === 0 ? null : `${words} ${listInWords(names)}`;
  };
  const line = [
    said("coming", "Coming to"),
    said("not_coming", "Can’t come to"),
    said("waiting", "Not said yet for"),
  ].filter(Boolean);
  return line.join(". ") || "Not asked to a function yet";
}

export type AskedFunction = Pick<Answers[number], "id" | "name">;

/** The functions anybody in a household is asked to, in the order the wedding has them. */
export function askedFunctions(
  people: ClientHouseholdDetail["guests"],
  order: readonly string[],
): readonly AskedFunction[] {
  const asked = new Map(
    people.flatMap(({ answers }) => answers.map(({ id, name }) => [id, { id, name }] as const)),
  );
  // One that is not among the wedding's stands after those that are.
  const place = (id: string): number => (order.includes(id) ? order.indexOf(id) : order.length);
  return [...asked.values()].sort((one, other) => place(one.id) - place(other.id));
}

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
