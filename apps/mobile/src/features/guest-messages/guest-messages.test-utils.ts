import type {
  GuestBatch,
  GuestBatchCheck,
  GuestMessage,
  GuestReminders,
  MeResponse,
} from "@ampm/core";

import type { Route } from "../../test/api";
import { LINKS } from "../guest-help/guest-help.test-utils";
import {
  guestsMe,
  householdFixture,
  KAPOOR,
  KAPOOR_ID,
  ok,
  WEDDING,
  type WeddingsApi,
} from "../guests/guests.test-utils";
import { ON_IT } from "../wedding-functions/wedding-functions.test-utils";
import {
  AGREED,
  EVERY,
  invitationsApi,
} from "../wedding-invitations/wedding-invitations.test-utils";

/*
 * Test helpers for what the guests are sent (D-373): a batch of the save the date, four messages of it, and an API that
 * answers for both. Tests only; every name and number is made up.
 */

const id = (suffix: string): string => `018f0000-0000-7000-8000-0000001c${suffix}`;

export const BATCH_ID = id("0001");
export const AT_HAND_ID = id("0011");
export const SENT_ID = id("0012");
export const FAILED_ID = id("0013");
const AMAN = { id: id("0021"), name: "Aman Verma" };

export const BATCHES = `${WEDDING}/guest-batches`;
export const BATCH = `${BATCHES}/${BATCH_ID}`;
export const MESSAGES = `${WEDDING}/guest-messages`;
export const HAND = `${MESSAGES}/${AT_HAND_ID}/by-hand`;

const OF_IT = { id: AGREED.id, title: AGREED.title, type: AGREED.type };
const NONE = { waiting: 0, sending: 0, byHand: 0, sent: 0, delivered: 0, failed: 0, cancelled: 0 };

export const batchFixture = (overrides: Partial<GuestBatch> = {}): GuestBatch => ({
  id: BATCH_ID,
  invitation: OF_IT,
  versionNumber: 1,
  channel: "whatsapp",
  who: { side: "groom", language: null, unansweredOnly: false },
  state: "done",
  sendAt: "2026-11-06T06:30:00.000Z",
  askedBy: AMAN,
  counts: { ...NONE, homes: 61, sent: 40, delivered: 20, failed: 1, opened: 57 },
  createdAt: "2026-11-06T06:30:00.000Z",
  ...overrides,
});

/** A batch with two to send by hand and one that has still to go. */
export const HALF_WAY = batchFixture({
  state: "by_hand",
  counts: { ...NONE, homes: 5, waiting: 1, byHand: 2, sent: 1, failed: 1, opened: 0 },
});

export const messageFixture = (overrides: Partial<GuestMessage> = {}): GuestMessage => ({
  id: SENT_ID,
  batchId: BATCH_ID,
  invitation: OF_IT,
  household: { id: KAPOOR_ID, name: "Kapoor", side: "groom" },
  to: "Rohan Kapoor",
  channel: "email",
  isByHand: false,
  status: "sent",
  reason: null,
  sentAt: "2026-11-06T06:30:00.000Z",
  sentBy: null,
  deliveredAt: null,
  openedAt: null,
  ...overrides,
});

export const AT_HAND = messageFixture({
  id: AT_HAND_ID,
  household: { id: id("0031"), name: "Mehta", side: "groom" },
  to: "Dev Mehta",
  channel: "whatsapp",
  isByHand: true,
  status: "by_hand",
  sentAt: null,
});
export const BY_AMAN = messageFixture({
  ...AT_HAND,
  status: "sent",
  sentAt: "2026-11-07T06:30:00.000Z",
  sentBy: AMAN,
});
export const FAILED = messageFixture({
  id: FAILED_ID,
  household: { id: id("0032"), name: "Rao", side: "groom" },
  to: "Sunita Rao",
  status: "failed",
  reason: "bounced",
  sentAt: null,
});

export const HAND_WORDS = {
  phone: "+911234567055",
  text: "Namaste Mehta family, join us & reply: https://ampm.example/rsvp#k=rvl_made-up",
};

export const checkFixture = (overrides: Partial<GuestBatchCheck> = {}): GuestBatchCheck => ({
  homes: 74,
  byEmail: 10,
  byWhatsapp: 60,
  byHand: 3,
  unreachable: 1,
  haveItAlready: 0,
  askedToNothing: 0,
  needSide: 0,
  sendAt: "2026-11-07T05:30:00.000Z",
  ...overrides,
});

export const REMINDERS = `${WEDDING}/guest-reminders`;

/** The reminders of a wedding: off, unless told otherwise. */
export const remindersFixture = (overrides: Partial<GuestReminders> = {}): GuestReminders => ({
  invitation: null,
  hindiInvitation: null,
  othersRead: null,
  policy: { everyDays: 7, times: 2, callAfterDays: 2 },
  next: null,
  ...overrides,
});

export const page = (items: readonly unknown[]) => ok({ items, nextCursor: null });

/** Somebody of the wedding's team, with both switches on. */
export const onIt = (role: MeResponse["roles"][number], features?: string[]): MeResponse =>
  guestsMe([role], { ...ON_IT, ...(features && { features }) });

/** The API for what goes to the guests of a wedding, whose save the date the family said yes to. */
export function sendingApi(
  me: MeResponse = onIt("RG"),
  routes: Readonly<Record<string, Route>> = {},
): WeddingsApi {
  return invitationsApi(me, EVERY, {
    [BATCHES]: (init) => (init?.method === "POST" ? ok(batchFixture()) : page([batchFixture()])),
    [`${BATCHES}/check`]: () => ok(checkFixture()),
    [`${BATCHES}/try`]: () => ok({ to: "zoya@example.com" }),
    [BATCH]: () => ok(HALF_WAY),
    [`${BATCH}/cancel`]: () => ok(batchFixture({ state: "cancelled" })),
    [`${BATCH}/retry`]: () => ok({ homes: 1 }),
    [MESSAGES]: () => page([AT_HAND, messageFixture(), FAILED]),
    [HAND]: (init) => (init?.method === "POST" ? ok(BY_AMAN) : ok(HAND_WORDS)),
    [REMINDERS]: () => ok(remindersFixture()),
    [LINKS]: () => page([]),
    [KAPOOR]: () => ok(householdFixture()),
    ...routes,
  });
}
