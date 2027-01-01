import {
  formatNearDay,
  indiaDay,
  type GuestCall,
  type GuestCallFigures,
  type GuestCallOutcome,
  type Household,
  type HomesToCallPage,
  type HomesToCallShow,
  type HomeToCall,
} from "@ampm/core";
import type { EmptyStateProps, StatusTone } from "@ampm/ui";

import type { PageFigure } from "@/components/page-figures";
import { guestName, peopleWords, SIDE_WORDS } from "@/features/guests/guests.format";
import { firstNameOf } from "@/features/wedding-requests/queue.format";

import type { Coming } from "./call-form";

/* The words of whom to call and what came of it (TW-53, D-375). No fetching. */

type None = Pick<EmptyStateProps, "title" | "description">;

export interface CallsViewOption {
  readonly value: HomesToCallShow;
  readonly label: string;
  readonly none: None;
}

export const CALLS_VIEWS: readonly CallsViewOption[] = [
  {
    value: "now",
    label: "All",
    none: {
      title: "Nobody to call",
      description:
        "A home shows here once it hasn’t answered its reminders, or when a message didn’t reach it.",
    },
  },
  {
    value: "mine",
    label: "Mine",
    none: {
      title: "You have none",
      description: "The homes you called last show here when it’s time to call them again.",
    },
  },
  {
    value: "later",
    label: "Later",
    none: {
      title: "None for later",
      description: "A home you called shows here until the day to call it again.",
    },
  },
];

/** Over the page: "23 homes to call". */
export function callsTitle(counts: HomesToCallPage["counts"] | undefined): string {
  if (!counts) return "Homes to call";
  if (counts.now === 0) return "Nobody to call";
  return counts.now === 1 ? "1 home to call" : `${counts.now} homes to call`;
}

/**
 * Why a home is on the list.
 *
 * @example
 * reasonWords(home, now); // "Asked us to call on 14 Nov"
 */
export function reasonWords(home: HomeToCall, now: Date): string {
  const { reason, from, askedAt, openedAt } = home;
  switch (reason) {
    case "asked_back":
      return from === indiaDay(now)
        ? "Asked us to call today"
        : `Asked us to call on ${formatNearDay(from, now)}`;
    case "no_answer":
      return "Nobody answered the last call";
    case "wrong_number":
      return "The number we have is not theirs";
    case "not_arrived":
      return "The last message didn’t arrive";
    case "new_function":
      return "Asked to something more since they replied";
    case "last_day":
      return "The last day to answer is over";
    case "maybe":
      return "Said maybe";
    case "still_open":
      return "Hasn’t said everything yet";
    case "quiet":
      if (openedAt) return `Opened their link on ${formatNearDay(openedAt, now)}, no answer`;
      return askedAt ? `No answer since ${formatNearDay(askedAt, now)}` : "No answer yet";
  }
}

/** Under the home's name: "4 people, groom’s side. Said maybe". */
export function homeLine(home: HomeToCall, now: Date): string {
  const { people, household } = home;
  const who = `${peopleWords(people)}, ${SIDE_WORDS[household.side].long.toLowerCase()}`;
  return `${who}. ${reasonWords(home, now)}`;
}

const TIMES = ["Not called", "Called once", "Called twice"] as const;

/** "Not called", "Called once", "Called 3 times". */
export const triesWords = (tries: number): string => TIMES[tries] ?? `Called ${tries} times`;

/** At the end of a home's row: what its place on the list means, over how often it was called. */
export interface RowEnd {
  readonly label: string;
  readonly tone: StatusTone;
}

/**
 * What stands at the end of a row: a number to put right, a call they asked for, the day a home comes back to the list,
 * or that it is the next one. Nothing for the rest: their turn comes.
 *
 * @example
 * rowEnd(home, { show: "later", isFirst: true }, now); // { label: "14 November", tone: "info" }
 */
export function rowEnd(
  { reason, from }: Pick<HomeToCall, "reason" | "from">,
  { show, isFirst }: { readonly show: HomesToCallShow; readonly isFirst: boolean },
  now: Date,
): RowEnd | null {
  if (show === "later") return { label: formatNearDay(from, now), tone: "info" };
  if (reason === "wrong_number") return { label: "Wrong number", tone: "danger" };
  if (reason === "asked_back") return { label: "Today", tone: "danger" };
  return isFirst ? { label: "Next", tone: "info" } : null;
}

const WHOLE_HOME = ["", "", ", both"] as const;

/** One of the three answers to "Are they coming?". */
export interface ComingChoice {
  readonly value: Coming;
  readonly title: string;
  readonly detail?: string;
}

/**
 * Whether they come, said of what is still open: `people` and `functions` are how many of each wait for an answer.
 *
 * @example
 * comingChoices(2, 4)[0]; // { value: "yes", title: "Yes, both, to everything", detail: "Take a function off if they say so" }
 */
export function comingChoices(people: number, functions: number): readonly ComingChoice[] {
  const who = WHOLE_HOME[people] ?? `, all ${people}`;
  const isMany = functions > 1;
  return [
    {
      value: "yes",
      title: `Yes${who}${isMany ? ", to everything" : ""}`,
      ...(isMany ? { detail: "Take a function off if they say so" } : {}),
    },
    people === 1
      ? { value: "some", title: "In part", detail: "Choose for each function" }
      : { value: "some", title: "Some of them", detail: "Choose for each person" },
    { value: "no", title: people === 1 ? "No" : "No, nobody" },
  ];
}

export const OUTCOME_WORDS: Readonly<Record<GuestCallOutcome, string>> = {
  answered: "They answered",
  no_answer: "Nobody answered",
  call_back: "Asked us to call again",
  wrong_number: "Wrong number",
};

/** One call in two lines: what came of it and who called, then what they said and when to call again. */
export function callLines(call: GuestCall, now: Date): { value: string; detail?: string } {
  const { outcome, calledBy, note, callAgainOn } = call;
  const detail = [note, callAgainOn && `To call again on ${formatNearDay(callAgainOn, now)}`]
    .filter(Boolean)
    .join(". ");
  return {
    value: `${OUTCOME_WORDS[outcome]}, ${firstNameOf(calledBy.name)}`,
    ...(detail ? { detail } : {}),
  };
}

/** Whom of a household to ask for, and the number: the first adult who has one, else the main contact. */
export function whomToRing({ guests }: Pick<Household, "guests">): {
  readonly name: string | null;
  readonly phone: string | null;
} {
  const adults = guests.filter(({ ageBand }) => ageBand === "adult");
  const numberOf = (guest: Household["guests"][number]) => guest.phone ?? guest.whatsappNumber;
  const who = adults.find((guest) => numberOf(guest) !== null) ?? adults[0] ?? guests[0];
  return who ? { name: guestName(who), phone: numberOf(who) } : { name: null, phone: null };
}

/** What each way of saying a call says once it is kept. */
export function keptWords(call: GuestCall, now: Date): string {
  switch (call.outcome) {
    case "answered":
      return "What they said is written down";
    case "no_answer":
      return "They’re on tomorrow’s list again";
    case "call_back":
      return call.callAgainOn
        ? `They’re on the list again on ${formatNearDay(call.callAgainOn, now)}`
        : "They’re on the list again";
    case "wrong_number":
      return "Marked as a wrong number";
  }
}

/** How the homes answered, in the four figures under the list. */
export function callFigures(figures: GuestCallFigures): readonly PageFigure[] {
  const { linksSent, linksOpened, notReached, repliedOnline, repliedToUs } = figures;
  return [
    { key: "online", value: String(repliedOnline), note: "From their link" },
    { key: "told", value: String(repliedToUs), note: "We wrote down" },
    {
      key: "opened",
      value: String(linksOpened),
      note: linksSent === 0 ? "Opened a link" : `Opened their link, of ${linksSent}`,
    },
    { key: "not-reached", value: String(notReached), note: "Never reached" },
  ];
}
