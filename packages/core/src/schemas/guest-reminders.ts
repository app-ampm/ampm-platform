import { z } from "zod";

import { uuid } from "./common";
import { guestLinkSide } from "./guest-links";

/*
 * The reminders AMPM sends a wedding's guests by itself, and when the team starts to call (TW-41, TW-53, U-5, D-375).
 * Nothing goes out before the RSVP team switches it on for a wedding, with a reminder the family said yes to. For the
 * team only.
 */

/**
 * How homes that have not answered are asked again (`guests.reminders`): the first reminder so many days after the
 * invitation went, each other as many days after the last, and then somebody calls.
 *
 * @example
 * guestRemindersPolicy.parse({}); // { everyDays: 7, times: 2, callAfterDays: 2 }: on day 7 and 14, a call from day 16
 */
export const guestRemindersPolicy = z.object({
  everyDays: z.number().int().min(1).max(60).default(7),
  /** 0 sends none, and leaves it to the calls. */
  times: z.number().int().min(0).max(5).default(2),
  /** How long the last reminder gets before the home is on the list of calls. */
  callAfterDays: z.number().int().min(0).max(30).default(2),
});
export type GuestRemindersPolicy = z.infer<typeof guestRemindersPolicy>;

/** One of the wedding's reminders, and whether its words can go: the family may have taken its yes back. */
const reminderChosen = z.object({ id: uuid, title: z.string(), isAgreed: z.boolean() }).strict();

/** How one wedding reminds its guests. */
export const guestReminders = z
  .object({
    /** The reminder that goes out by itself; null while none does. */
    invitation: reminderChosen.nullable(),
    /** The one for homes that read Hindi; null when they get the same as everybody. */
    hindiInvitation: reminderChosen.nullable(),
    /** Whose words a home of both sides, or of neither, reads, when each side has its own. */
    othersRead: guestLinkSide.nullable(),
    policy: guestRemindersPolicy,
    /** The next day on which reminders are due as things stand now, and to how many homes; null when none are. */
    next: z.object({ on: z.iso.date(), homes: z.number().int() }).strict().nullable(),
  })
  .strict();
export type GuestReminders = z.infer<typeof guestReminders>;

/** The whole of it. No invitation, no reminders. */
export const guestRemindersRequest = z
  .object({
    invitationId: uuid.nullable(),
    hindiInvitationId: uuid.nullable().default(null),
    othersRead: guestLinkSide.nullable().default(null),
  })
  .strict()
  .refine(
    ({ invitationId, hindiInvitationId }) => invitationId !== null || hindiInvitationId === null,
    { path: ["invitationId"], message: "Choose the reminder everybody else gets first" },
  );
export type GuestRemindersRequest = z.output<typeof guestRemindersRequest>;
export type GuestRemindersInput = z.input<typeof guestRemindersRequest>;
