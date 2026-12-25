import { z } from "zod";

import { cursorQuery, isoDateTime, optionalText, page, uuid } from "./common";
import { guestAnswers } from "./guest-replies";
import { guestSide } from "./guests";
import { householdLanguage } from "./households";

/*
 * Calling the homes that stay quiet (TW-53, U-5, D-375): whom to call and why, and each call with what came of it. Who is
 * on the list is worked out each time it is read, so a home that answers is off it at once. For the team only.
 */

/** What came of a call. `answered`: somebody spoke with us, whether or not they said who comes. */
export const guestCallOutcome = z.enum(["answered", "no_answer", "call_back", "wrong_number"]);
export type GuestCallOutcome = z.infer<typeof guestCallOutcome>;

export const GUEST_CALL_NOTE_MAX = 500;

/** A call that was made. What they said of who comes is kept with it, as a reply told by phone. */
export const guestCallRequest = z
  .object({
    outcome: guestCallOutcome,
    answers: guestAnswers.default([]),
    note: optionalText(GUEST_CALL_NOTE_MAX).default(null),
    /** The day they want us to call again. */
    callAgainOn: z.iso.date().nullable().default(null),
  })
  .strict()
  .superRefine(({ outcome, answers, callAgainOn }, context) => {
    const refuse = (path: string, message: string) =>
      context.addIssue({ code: "custom", path: [path], message });
    if (answers.length > 0 && outcome !== "answered") {
      refuse("answers", "Only somebody who answered can say who comes");
    }
    if (outcome === "call_back" && callAgainOn === null) {
      refuse("callAgainOn", "Say on which day to call them again");
    }
    if (outcome === "wrong_number" && callAgainOn !== null) {
      refuse("callAgainOn", "A wrong number is not called again");
    }
  });
export type GuestCallRequest = z.output<typeof guestCallRequest>;
export type GuestCallInput = z.input<typeof guestCallRequest>;

/** One call. */
export const guestCall = z
  .object({
    id: uuid,
    outcome: guestCallOutcome,
    note: z.string().nullable(),
    callAgainOn: z.iso.date().nullable(),
    calledAt: isoDateTime,
    calledBy: z.object({ id: uuid, name: z.string() }).strict(),
  })
  .strict();
export type GuestCall = z.infer<typeof guestCall>;

/** Every call to one household, the last first. */
export const guestCalls = z.object({ items: z.array(guestCall) }).strict();
export type GuestCalls = z.infer<typeof guestCalls>;

/**
 * Why a home is to be called. After a call: `asked_back` on a day they named, `no_answer`, `wrong_number`, `maybe` when
 * all that is open is a maybe, `still_open` for anything else. Before any: `not_arrived` when the last message failed,
 * `new_function` when they replied and were asked to something more since, which their link no longer takes, `quiet`
 * after the reminders, `last_day` once the last day to answer is past, and `maybe`.
 */
export const homeCallReason = z.enum([
  "asked_back",
  "no_answer",
  "wrong_number",
  "not_arrived",
  "new_function",
  "quiet",
  "last_day",
  "maybe",
  "still_open",
]);
export type HomeCallReason = z.infer<typeof homeCallReason>;

/** A home to call. */
export const homeToCall = z
  .object({
    household: z
      .object({ id: uuid, name: z.string(), side: guestSide, language: householdLanguage })
      .strict(),
    people: z.number().int(),
    /** Whom to ask for, and the number: the main contact, or another adult who has one. */
    to: z.string().nullable(),
    phone: z.string().nullable(),
    reason: homeCallReason,
    /** The day from which it is on the list. */
    from: z.iso.date(),
    /** When its last invitation or reminder went out, and when its link was last opened. */
    askedAt: isoDateTime.nullable(),
    openedAt: isoDateTime.nullable(),
    /** How often it was called, and what came of the last one. */
    tries: z.number().int(),
    lastCall: guestCall.nullable(),
  })
  .strict();
export type HomeToCall = z.infer<typeof homeToCall>;

/** `now`: to call today. `mine`: of those, the ones I called last. `later`: called, and to be called again on a day. */
export const homesToCallShow = z.enum(["now", "mine", "later"]);
export type HomesToCallShow = z.infer<typeof homesToCallShow>;

export const homesToCallQuery = cursorQuery.extend({
  cursor: z.string().max(1000).optional(),
  show: homesToCallShow.default("now"),
});
export type HomesToCallQuery = z.infer<typeof homesToCallQuery>;

/** One page: those who asked for today first, wrong numbers last, and the longest wait first in between. */
export const homesToCallPage = page(homeToCall)
  .extend({
    counts: z
      .object({ now: z.number().int(), mine: z.number().int(), later: z.number().int() })
      .strict(),
  })
  .strict();
export type HomesToCallPage = z.infer<typeof homesToCallPage>;

/** How the wedding's homes answer, over all of them. */
export const guestCallFigures = z
  .object({
    /** Homes whose own link went out, and those who opened it. */
    linksSent: z.number().int(),
    linksOpened: z.number().int(),
    /** Homes the last invitation or reminder did not reach. */
    notReached: z.number().int(),
    /** Homes that replied from their link, and homes that told somebody of the team. */
    repliedOnline: z.number().int(),
    repliedToUs: z.number().int(),
  })
  .strict();
export type GuestCallFigures = z.infer<typeof guestCallFigures>;
