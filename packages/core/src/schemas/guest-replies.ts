import { z } from "zod";

import { isoDateTime, uuid } from "./common";
import { attendanceStatus, GUEST_FUNCTIONS_MAX } from "./guests";
import { HOUSEHOLD_GUESTS_MAX } from "./households";

/*
 * What a household answered, as the team writes it down after a call or a message (TW-51, AC-10.2, D-359). It changes
 * the same answers a guest gives from a link, and what was told that day is kept as it was told.
 */

/** How a household told AMPM; `web` is a guest's own link. */
export const replyChannel = z.enum(["web", "phone", "whatsapp", "email", "in_person"]);
export type ReplyChannel = z.infer<typeof replyChannel>;

/** The ways somebody of the team hears it. */
export const toldChannel = replyChannel.exclude(["web"]);
export type ToldChannel = z.infer<typeof toldChannel>;

/** One guest's answer for one function they are asked to; `no_response` takes back one written down by mistake. */
export const guestAnswer = z
  .object({ guestId: uuid, functionId: uuid, status: attendanceStatus })
  .strict();
export type GuestAnswer = z.infer<typeof guestAnswer>;

/** The answers of one household, each place once. */
export const guestAnswers = z
  .array(guestAnswer)
  .max(HOUSEHOLD_GUESTS_MAX * GUEST_FUNCTIONS_MAX)
  .refine(
    (answers) =>
      new Set(answers.map(({ guestId, functionId }) => `${guestId} ${functionId}`)).size ===
      answers.length,
    "Give one answer for each guest and function",
  );

/** What a household said: only the answers they gave. The others stay as they are. */
export const householdReplyRequest = z
  .object({ channel: toldChannel, answers: guestAnswers.min(1) })
  .strict();
export type HouseholdReplyRequest = z.infer<typeof householdReplyRequest>;

/** One time a household answered: when, how, and who wrote it down. */
export const householdReply = z
  .object({
    id: uuid,
    channel: replyChannel,
    submittedAt: isoDateTime,
    /** Who of the team wrote it down; null when a guest answered from their link. */
    writtenBy: z.string().nullable(),
    /** How many people it was about, and how many of them come to something. */
    people: z.number().int(),
    coming: z.number().int(),
  })
  .strict();
export type HouseholdReply = z.infer<typeof householdReply>;

/** Every time a household answered, the last first. */
export const householdReplies = z.object({ items: z.array(householdReply) }).strict();
export type HouseholdReplies = z.infer<typeof householdReplies>;
