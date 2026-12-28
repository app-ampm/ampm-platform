import { z } from "zod";

import { cursorQuery, isoDateTime, page, uuid } from "./common";
import { guestLinkSide } from "./guest-links";
import { guestSide } from "./guests";
import { householdLanguage } from "./households";
import { invitationType } from "./invitations";

/*
 * An invitation on its way to the guests (module J, TW-41's sending and TW-54, D-372). What the family said yes to goes
 * out in batches, one message to each household: by email, by WhatsApp through a provider, or by hand, when somebody
 * of the team sends the ready message from their own WhatsApp. Nobody is written to between 21:00 and 09:00
 * (`message-hours.ts`). For the team only: a client reads numbers, never these.
 */

/** How a batch is meant to go out; what an invitation says of text messages and print is not sent from here. */
export const guestMessageChannel = z.enum(["email", "whatsapp"]);
export type GuestMessageChannel = z.infer<typeof guestMessageChannel>;

/**
 * Where one household's message is. `waiting`: its time has not come. `sending`: with the mail server or the provider.
 * `by_hand`: ready for somebody to send. `delivered`: the provider says it arrived, which a message sent by hand never
 * does.
 */
export const guestMessageStatus = z.enum([
  "waiting",
  "sending",
  "by_hand",
  "sent",
  "delivered",
  "failed",
  "cancelled",
]);
export type GuestMessageStatus = z.infer<typeof guestMessageStatus>;

/**
 * Why a message failed (the first five), or was not sent (the others): `answered` before its time came, `left_list`,
 * `words_changed` when the family no longer stands by the words, and `called_off` by the team or with the wedding.
 */
export const guestMessageReason = z.enum([
  "no_address",
  "refused",
  "bounced",
  "gave_up",
  "wrong_number",
  "answered",
  "left_list",
  "words_changed",
  "called_off",
]);
export type GuestMessageReason = z.infer<typeof guestMessageReason>;

/** The most households one batch goes to. */
export const GUEST_BATCH_MAX = 2000;
/** The most a batch can name one by one. */
export const GUEST_BATCH_CHOSEN_MAX = 500;
/** How often one household gets the same invitation within a day, however often somebody sends it again. */
export const GUEST_MESSAGE_TIMES_A_DAY = 3;

const whoFields = {
  /** One side's households alone; null for all of them. */
  side: guestSide.nullable(),
  /** Those AMPM writes to in this language alone, for words that are in it. */
  language: householdLanguage.nullable(),
  /** Those that have something left to answer, asked again when its time comes. */
  unansweredOnly: z.boolean(),
};

/** Whom a batch goes to. */
export const guestBatchWho = z.object(whoFields).strict();
export type GuestBatchWho = z.infer<typeof guestBatchWho>;

const requestFields = {
  invitationId: uuid,
  channel: guestMessageChannel,
  side: whoFields.side.default(null),
  language: whoFields.language.default(null),
  unansweredOnly: whoFields.unansweredOnly.default(false),
  /** These households alone, of those the rest leaves. */
  householdIds: z.array(uuid).min(1).max(GUEST_BATCH_CHOSEN_MAX).nullable().default(null),
  /** Whether those who have this invitation already get it again. */
  again: z.boolean().default(false),
  /** Which side's words a household of both sides, or of neither, reads, when each side has its own. */
  othersRead: guestLinkSide.nullable().default(null),
  /** When it goes; null for now, or for nine in the morning when it is too late in the day. */
  sendAt: isoDateTime.nullable().default(null),
};

/** Send an invitation the family said yes to. The same request asks what would happen (`/check`). */
export const guestBatchRequest = z.object(requestFields).strict();
export type GuestBatchRequest = z.output<typeof guestBatchRequest>;
export type GuestBatchInput = z.input<typeof guestBatchRequest>;

/** Send an invitation's message to the person who asks, by email, to see it before the guests do. */
export const guestBatchTryRequest = z
  .object({
    invitationId: uuid,
    language: householdLanguage.default("en"),
    /** Whose words, when each side has its own. */
    side: guestLinkSide.default("bride"),
  })
  .strict();
export type GuestBatchTryRequest = z.output<typeof guestBatchTryRequest>;
export type GuestBatchTryInput = z.input<typeof guestBatchTryRequest>;

/** What a batch would do, before it is sent. */
export const guestBatchCheck = z
  .object({
    /** How many households it goes to, and how: these four add up to it. */
    homes: z.number().int(),
    byEmail: z.number().int(),
    byWhatsapp: z.number().int(),
    byHand: z.number().int(),
    /** Neither an address nor a number that this invitation may use. */
    unreachable: z.number().int(),
    /** Left out, since they have it already. */
    haveItAlready: z.number().int(),
    /** Of the homes, those with nobody asked to any function yet: their link has nothing to answer. */
    askedToNothing: z.number().int(),
    /** Of the homes, those for which `othersRead` has to be said. */
    needSide: z.number().int(),
    sendAt: isoDateTime,
  })
  .strict();
export type GuestBatchCheck = z.infer<typeof guestBatchCheck>;

/** Where a batch is: `by_hand` once all that is left is for the team to send. */
export const guestBatchState = z.enum(["scheduled", "sending", "by_hand", "done", "cancelled"]);
export type GuestBatchState = z.infer<typeof guestBatchState>;

/** How many of a batch's messages are where; they add up to `homes`. */
export const guestBatchCounts = z
  .object({
    homes: z.number().int(),
    waiting: z.number().int(),
    sending: z.number().int(),
    byHand: z.number().int(),
    sent: z.number().int(),
    delivered: z.number().int(),
    failed: z.number().int(),
    cancelled: z.number().int(),
    /** Of those sent, whose link was opened since; null for a save the date, which carries none. */
    opened: z.number().int().nullable(),
  })
  .strict();
export type GuestBatchCounts = z.infer<typeof guestBatchCounts>;

const person = z.object({ id: uuid, name: z.string() }).strict();

export const guestBatch = z
  .object({
    id: uuid,
    invitation: z.object({ id: uuid, title: z.string(), type: invitationType }).strict(),
    versionNumber: z.number().int(),
    channel: guestMessageChannel,
    who: guestBatchWho,
    state: guestBatchState,
    sendAt: isoDateTime,
    /** Null for one AMPM's own schedule sent. */
    askedBy: person.nullable(),
    counts: guestBatchCounts,
    createdAt: isoDateTime,
  })
  .strict();
export type GuestBatch = z.infer<typeof guestBatch>;

/** The newest first. */
export const guestBatchPage = page(guestBatch);
export type GuestBatchPage = z.infer<typeof guestBatchPage>;

export const guestBatchesQuery = cursorQuery.extend({
  cursor: uuid.optional(),
  invitationId: uuid.optional(),
});
export type GuestBatchesQuery = z.infer<typeof guestBatchesQuery>;

/** One household's message. */
export const guestMessage = z
  .object({
    id: uuid,
    batchId: uuid,
    invitation: z.object({ id: uuid, title: z.string(), type: invitationType }).strict(),
    household: z.object({ id: uuid, name: z.string(), side: guestSide }).strict(),
    /** Whom of them it is written to; null while nobody was chosen, or nobody could be. */
    to: z.string().nullable(),
    channel: guestMessageChannel,
    isByHand: z.boolean(),
    status: guestMessageStatus,
    reason: guestMessageReason.nullable(),
    sentAt: isoDateTime.nullable(),
    /** Who sent it by hand. */
    sentBy: person.nullable(),
    deliveredAt: isoDateTime.nullable(),
    /** When its link was last opened, since the message went. */
    openedAt: isoDateTime.nullable(),
  })
  .strict();
export type GuestMessage = z.infer<typeof guestMessage>;

/** The newest first. */
export const guestMessagePage = page(guestMessage);
export type GuestMessagePage = z.infer<typeof guestMessagePage>;

export const guestMessagesQuery = cursorQuery.extend({
  cursor: uuid.optional(),
  batchId: uuid.optional(),
  householdId: uuid.optional(),
  status: guestMessageStatus.optional(),
});
export type GuestMessagesQuery = z.infer<typeof guestMessagesQuery>;

/** A message ready to be sent by hand: the number it goes to and all its words, the household's own link in them. */
export const guestHandMessage = z.object({ phone: z.string(), text: z.string() }).strict();
export type GuestHandMessage = z.infer<typeof guestHandMessage>;

/** What came of a message sent by hand. `by_hand` takes a slip of the finger back. */
export const guestHandOutcome = z
  .object({ outcome: z.enum(["sent", "wrong_number", "by_hand"]) })
  .strict();
export type GuestHandOutcome = z.infer<typeof guestHandOutcome>;

/** How many failed messages of a batch were set to go again. */
export const guestBatchRetried = z.object({ homes: z.number().int() }).strict();
export type GuestBatchRetried = z.infer<typeof guestBatchRetried>;
