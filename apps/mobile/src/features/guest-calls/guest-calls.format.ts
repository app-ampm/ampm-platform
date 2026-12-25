import {
  formatShortDay,
  indiaDay,
  type GuestCall,
  type GuestCallFigures,
  type GuestCallOutcome,
  type Household,
  type HomesToCallPage,
  type HomesToCallShow,
  type HomeToCall,
} from "@ampm/core";
import type { EmptyStateProps } from "@ampm/ui";

import { percentWords } from "@/features/guest-messages/guest-messages.format";
import { guestName, peopleWords, SIDE_WORDS } from "@/features/guests/guests.format";
import { firstNameOf } from "@/features/wedding-requests/queue.format";

/* The words of whom to call and what came of it (TW-53, D-375). No fetching. */

type None = Pick<EmptyStateProps, "title" | "description">;

export interface CallsViewOption {
  readonly value: HomesToCallShow;
  readonly label: string;
  /** Over the list. */
  readonly title: string;
  readonly none: None;
}

export const CALLS_VIEWS: readonly CallsViewOption[] = [
  {
    value: "now",
    label: "All",
    title: "Next to call",
    none: {
      title: "Nobody to call",
      description:
        "A home shows here once it hasn’t answered its reminders, or when a message didn’t reach it.",
    },
  },
  {
    value: "mine",
    label: "Mine",
    title: "Yours to call again",
    none: {
      title: "You have none",
      description: "The homes you called last show here when it’s time to call them again.",
    },
  },
  {
    value: "later",
    label: "Later",
    title: "To call another day",
    none: {
      title: "None for later",
      description: "A home you called shows here until the day to call it again.",
    },
  },
];

/** Over the page: "23 homes to call". */
export function callsTitle(counts: HomesToCallPage["counts"] | undefined): string {
  if (!counts) return "Calls and links";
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
        : `Asked us to call on ${formatShortDay(from, now)}`;
    case "no_answer":
      return "Nobody answered the last call";
    case "wrong_number":
      return "Wrong number, so it needs another one";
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
      if (openedAt) return `Opened their link on ${formatShortDay(openedAt, now)}, no answer`;
      return askedAt ? `No answer since ${formatShortDay(askedAt, now)}` : "No answer yet";
  }
}

/** Under the home's name: "4 people, groom’s side. Said maybe". */
export function homeLine(home: HomeToCall, now: Date): string {
  const { people, household } = home;
  const who = `${peopleWords(people)}, ${SIDE_WORDS[household.side].long.toLowerCase()}`;
  return `${who}. ${reasonWords(home, now)}`;
}

/** "Not called", "1 try", "3 tries". */
export function triesWords(tries: number): string {
  if (tries === 0) return "Not called";
  return tries === 1 ? "1 try" : `${tries} tries`;
}

/** At the end of a row: how often it was called, or the day it comes back. */
export const rowEnd = (home: HomeToCall, show: HomesToCallShow, now: Date): string =>
  show === "later" ? formatShortDay(home.from, now) : triesWords(home.tries);

export const OUTCOME_WORDS: Readonly<Record<GuestCallOutcome, string>> = {
  answered: "They answered",
  no_answer: "Nobody answered",
  call_back: "Asked us to call again",
  wrong_number: "Wrong number",
};

/** One call in two lines: what came of it and who called, then what they said and when to call again. */
export function callLines(call: GuestCall, now: Date): { value: string; detail?: string } {
  const { outcome, calledBy, note, callAgainOn } = call;
  const detail = [note, callAgainOn && `To call again on ${formatShortDay(callAgainOn, now)}`]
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
        ? `They’re on the list again on ${formatShortDay(call.callAgainOn, now)}`
        : "They’re on the list again";
    case "wrong_number":
      return "Marked as a wrong number";
  }
}

export interface CallFigure {
  readonly key: string;
  readonly label: string;
  readonly value: string;
  readonly caption: string;
}

/** The four numbers under the list. */
export function callFigures(figures: GuestCallFigures): readonly CallFigure[] {
  const { linksSent, linksOpened, notReached, repliedOnline, repliedToUs } = figures;
  return [
    {
      key: "opened",
      label: "Links opened",
      value: linksSent === 0 ? "0" : `${linksOpened} of ${linksSent}`,
      caption:
        linksSent === 0
          ? "No home was sent its link yet"
          : `${percentWords(linksOpened / linksSent)} of those sent one`,
    },
    {
      key: "not-reached",
      label: "Messages that failed",
      value: String(notReached),
      caption: "Homes it didn’t reach",
    },
    {
      key: "online",
      label: "Replied from their link",
      value: String(repliedOnline),
      caption: "Homes, by themselves",
    },
    {
      key: "told",
      label: "Told us",
      value: String(repliedToUs),
      caption: "Homes we wrote down",
    },
  ];
}
