import { z } from "zod";

import { AppError, type ErrorDetail } from "../errors";
import { optionalText, storableText, uuid } from "./common";
import {
  CHILD_AGE_MAX,
  CHILD_AGE_REFUSAL,
  dietaryPreference,
  GUEST_FUNCTIONS_MAX,
  guestAgeBand,
  isAgeOfBand,
} from "./guests";
import { programmeFileRequest } from "./family-files";
import { GUEST_MESSAGE_MAX, guestAnswerBy } from "./guest-help";
import { HOUSEHOLD_ALLOWANCE_MAX, HOUSEHOLD_GUESTS_MAX } from "./households";
import { rsvpTravel } from "./rsvp-travel";

/*
 * What a household sends once from its own page (GR-03, GR-04 and GR-06, AC-10.1, D-365): who comes to what, what they
 * eat, and what the hospitality team has to know. It is sent whole, so nothing is taken for an answer that nobody gave,
 * and from then on only the RSVP team changes it (AC-10.13).
 */

/** What somebody answers for one function: "maybe" is not for a guest to say. */
export const rsvpAnswer = z.object({ functionId: uuid, isComing: z.boolean() }).strict();
export type RsvpAnswer = z.infer<typeof rsvpAnswer>;

export const RSVP_FOOD_REFUSAL = "Choose what they eat";

/** The most a guest writes of an allergy, or of what helps them. */
export const RSVP_NEEDS_MAX = 500;

/** The longest first or last name of somebody the household brings along. */
export const RSVP_ADDED_NAME_MAX = 100;

const person = {
  /** One for each function they are asked to. */
  answers: z
    .array(rsvpAnswer)
    .min(1)
    .max(GUEST_FUNCTIONS_MAX)
    .refine((all) => new Set(all.map(({ functionId }) => functionId)).size === all.length, {
      message: "Give one answer for each function",
    }),
  /** Needed for whoever comes to anything. */
  dietaryPreference: dietaryPreference.nullable().default(null),
  /** SENSITIVE-GUEST, as is the next: for the hospitality team, and never sent back to a page. */
  allergiesText: optionalText(RSVP_NEEDS_MAX).default(null),
  accessibilityNeeds: optionalText(RSVP_NEEDS_MAX).default(null),
};

interface Fed {
  readonly answers: readonly RsvpAnswer[];
  readonly dietaryPreference: string | null;
}
const isFed = ({ answers, dietaryPreference: food }: Fed): boolean =>
  food !== null || !answers.some(({ isComing }) => isComing);
const UNFED = { path: ["dietaryPreference"], message: RSVP_FOOD_REFUSAL };

/** Somebody of the household. */
export const rsvpGuestReply = z
  .object({ id: uuid, ...person })
  .strict()
  .refine(isFed, UNFED);
export type RsvpGuestReply = z.output<typeof rsvpGuestReply>;

/** Somebody the household brings along, within its allowance; they are asked to whatever it is asked to. */
export const rsvpAddedGuest = z
  .object({
    firstName: storableText().min(1, "Enter their name").max(RSVP_ADDED_NAME_MAX),
    lastName: optionalText(RSVP_ADDED_NAME_MAX).default(null),
    ageBand: guestAgeBand.default("adult"),
    age: z.number().int().min(1).max(CHILD_AGE_MAX).nullable().default(null),
    ...person,
  })
  .strict()
  .refine(isFed, UNFED)
  .refine(({ ageBand, age }) => isAgeOfBand(ageBand, age), {
    path: ["age"],
    message: CHILD_AGE_REFUSAL,
  });
export type RsvpAddedGuest = z.output<typeof rsvpAddedGuest>;

/** `POST /rsvp/reply`. Sent again with the same `sendId`, it is the same reply and answers the same (AC-26.1). */
export const rsvpReplyRequest = z
  .object({
    sendId: uuid,
    /** The privacy notice the page showed (AC-27.1). */
    noticeVersion: z.string().min(1).max(40),
    /** Everybody of the household who is asked to something. */
    guests: z
      .array(rsvpGuestReply)
      .min(1)
      .max(HOUSEHOLD_GUESTS_MAX)
      .refine((all) => new Set(all.map(({ id }) => id)).size === all.length, {
        message: "Send each person once",
      }),
    added: z.array(rsvpAddedGuest).max(HOUSEHOLD_ALLOWANCE_MAX).default([]),
    /** Yes or no to messages on WhatsApp; null when they were not asked, which changes nothing. */
    takesWhatsapp: z.boolean().nullable().default(null),
    /** How they travel and whether they need a room, where the wedding asks; it may follow later. */
    travel: rsvpTravel.nullable().default(null),
  })
  .strict();
export type RsvpReplyRequest = z.output<typeof rsvpReplyRequest>;
export type RsvpReplyRequestInput = z.input<typeof rsvpReplyRequest>;

/** `POST /rsvp/ask`: a correction once the reply is sent, and a question before (GR-09, AC-10.13). */
export const rsvpAskRequest = z
  .object({
    message: storableText().min(1, "Write your message").max(GUEST_MESSAGE_MAX),
    answerBy: guestAnswerBy,
  })
  .strict();
export type RsvpAskRequest = z.infer<typeof rsvpAskRequest>;

/** `POST /rsvp/files`: the days they come to, for a phone's calendar or as a PDF to print (GR-07, D-369). */
export const rsvpFileRequest = programmeFileRequest.pick({ as: true });
export type RsvpFileRequest = z.infer<typeof rsvpFileRequest>;

/**
 * Why a reply was refused, a 409: `replied` (one was sent already, from this page or another), `changed` (the
 * household or what it is asked to is no longer what the page showed), `notice` (the privacy notice is newer) and
 * `received` (AMPM has this person's identity document already).
 */
export const rsvpReplyRefusal = z.enum(["replied", "changed", "notice", "received"]);
export type RsvpReplyRefusal = z.infer<typeof rsvpReplyRefusal>;

export const RSVP_REPLY_REFUSAL_MESSAGES: Readonly<Record<RsvpReplyRefusal, string>> = {
  replied: "We have your reply already. Ask the RSVP team to change it.",
  changed: "Your invitation has changed. Look at it again, then send your reply.",
  notice: "This page was updated. Open your link again to go on.",
  received: "We have this one already. Ask the RSVP team to change it.",
};

const REASON_PATH = "reason";

/**
 * The 409 a reply is refused with.
 *
 * @example
 * throw rsvpReplyError("replied");
 */
export const rsvpReplyError = (reason: RsvpReplyRefusal): AppError =>
  new AppError("conflict", RSVP_REPLY_REFUSAL_MESSAGES[reason], [
    { path: REASON_PATH, message: reason },
  ]);

/**
 * Why a reply was refused, or null when the error is about something else.
 *
 * @example
 * if (rsvpReplyRefusalOf(error) === "changed") readAgain();
 */
export function rsvpReplyRefusalOf(error: {
  readonly code: string;
  readonly details?: readonly ErrorDetail[] | undefined;
}): RsvpReplyRefusal | null {
  if (error.code !== "conflict") return null;
  const detail = error.details?.find(({ path }) => path === REASON_PATH);
  const reason = rsvpReplyRefusal.safeParse(detail?.message);
  return reason.success ? reason.data : null;
}
