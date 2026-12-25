import {
  addDays,
  isIsoDate,
  type AttendanceStatus,
  type GuestAnswer,
  type GuestCallInput,
  type GuestInvited,
  type Household,
} from "@ampm/core";

import { answersGiven, answersOf, type Answers } from "@/features/guests/reply-form";

/*
 * A call as the panel holds it (TW-53, D-375): whether they come, to which, and what else they said. "Yes" and "No" are
 * said of what is still open, so an answer that was given already stays as it is. No fetching, no rendering.
 */

export type Coming = "yes" | "some" | "no";

export interface CallDraft {
  /** Null until they say so. */
  readonly coming: Coming | null;
  /** With "yes": the functions they do not come to all the same. */
  readonly without: readonly string[];
  /** With "some": each person's answer to each function. */
  readonly answers: Answers;
  readonly note: string;
  /** The day to call them again: YYYY-MM-DD, or what was typed so far; null until somebody asks for one. */
  readonly again: string | null;
}

type Guests = Pick<Household, "guests">;

export const emptyCall = (household: Guests): CallDraft => ({
  coming: null,
  without: [],
  answers: answersOf(household),
  note: "",
  again: null,
});

const isOpen = ({ status }: Pick<GuestInvited, "status">): boolean =>
  status === "no_response" || status === "tentative";

/** What of a household is still open: how many people, and which functions. */
export interface StillOpen {
  readonly people: number;
  readonly functions: readonly GuestInvited[];
}

/** Who has still to answer, and for what: nobody asked, or only a maybe. */
export function stillOpen({ guests }: Guests): StillOpen {
  const each = guests.map(({ invitedTo = [] }) => invitedTo.filter(isOpen));
  const byId = new Map(each.flat().map((asked) => [asked.functionId, asked]));
  return { people: each.filter((open) => open.length > 0).length, functions: [...byId.values()] };
}

/** One answer for everybody, to all that is still open. */
const forOpen = (
  { guests }: Guests,
  statusOf: (functionId: string) => AttendanceStatus,
): GuestAnswer[] =>
  guests.flatMap(({ id: guestId, invitedTo = [] }) =>
    invitedTo
      .filter(isOpen)
      .map(({ functionId }) => ({ guestId, functionId, status: statusOf(functionId) })),
  );

/**
 * What they said of who comes, to send with the call: none while nobody chose.
 *
 * @example
 * answersSaid(household, opened, { ...draft, coming: "yes", without: [SANGEET] });
 * // coming to all that was open but the Sangeet
 */
export function answersSaid(
  household: Household,
  opened: Answers,
  { coming, without, answers }: CallDraft,
): GuestAnswer[] {
  switch (coming) {
    case "yes":
      return forOpen(household, (id) => (without.includes(id) ? "not_attending" : "attending"));
    case "no":
      return forOpen(household, () => "not_attending");
    case "some":
      return answersGiven(household, opened, answers);
    default:
      return [];
  }
}

const noteOf = ({ note }: CallDraft): string | null => note.trim() || null;

/** The call to write down once they said something: who comes, or only a note; null while there is neither. */
export function answeredCall(
  household: Household,
  opened: Answers,
  draft: CallDraft,
): GuestCallInput | null {
  const answers = answersSaid(household, opened, draft);
  const note = noteOf(draft);
  return answers.length === 0 && note === null ? null : { outcome: "answered", answers, note };
}

/** What is wrong with the day to call again; nothing while it is empty or right. */
export function againFault({ again }: Pick<CallDraft, "again">, today: string): string | undefined {
  if (again === null || again === "") return undefined;
  if (!isIsoDate(again)) return "Write a day, such as 12 Feb 2027";
  return again < today ? "Choose today or a day still to come" : undefined;
}

/** The call to write down for a home that asked for another day; null while the day is not right. */
export function laterCall(draft: CallDraft, today: string): GuestCallInput | null {
  const { again } = draft;
  if (!again || againFault(draft, today) !== undefined) return null;
  return { outcome: "call_back", callAgainOn: again, note: noteOf(draft) };
}

/** The day offered when somebody asks for another call: tomorrow. */
export const dayToOffer = (today: string): string => addDays(today, 1);

/** A call that nobody took, or that reached somebody else. */
export const lostCall = (
  outcome: "no_answer" | "wrong_number",
  draft: CallDraft,
): GuestCallInput => ({ outcome, note: noteOf(draft) });
