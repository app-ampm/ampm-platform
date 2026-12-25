import { z } from "zod";

import { cursorQuery, isoDateTime, page, uuid } from "./common";

/*
 * The links guests answer from, as the wedding's team hands them out (module J, TW-54, D-364). A link is for one
 * household, for a side or for the whole wedding (AMPM's answer Q7). Whoever holds a household's link is that
 * household; on the other two a guest first says who they are (`rsvp.ts`).
 */

export const guestLinkScope = z.enum(["household", "side", "wedding"]);
export type GuestLinkScope = z.infer<typeof guestLinkScope>;

/** The side a link is for. A household of both sides, or of neither, is found from either. */
export const guestLinkSide = z.enum(["bride", "groom"]);
export type GuestLinkSide = z.infer<typeof guestLinkSide>;

/** `expired`: its last day is over. `stopped`: the team stopped it, or put another in its place. */
export const guestLinkState = z.enum(["open", "expired", "stopped"]);
export type GuestLinkState = z.infer<typeof guestLinkState>;

export const guestLink = z
  .object({
    id: uuid,
    scope: guestLinkScope,
    side: guestLinkSide.nullable(),
    /** Whose it is, for a household's own. */
    household: z.object({ id: uuid, name: z.string() }).strict().nullable(),
    state: guestLinkState,
    /** The address to send; null once it is stopped, or when AMPM's key has changed since and it needs a new one. */
    url: z.string().nullable(),
    /** The last day it opens, chosen by the team; null follows the wedding's own last day. */
    lastDay: z.iso.date().nullable(),
    /** The day it stops opening, whichever of the two it is. */
    opensUntil: z.iso.date(),
    timesOpened: z.number().int(),
    lastOpenedAt: isoDateTime.nullable(),
    createdAt: isoDateTime,
    stoppedAt: isoDateTime.nullable(),
  })
  .strict();
export type GuestLink = z.infer<typeof guestLink>;

/** The newest first. */
export const guestLinkPage = page(guestLink);
export type GuestLinkPage = z.infer<typeof guestLinkPage>;

export const guestLinksQuery = cursorQuery.extend({
  /** `shared` leaves the links of a side and of the whole wedding. */
  kind: z.enum(["shared", "household"]).optional(),
  householdId: uuid.optional(),
  state: guestLinkState.optional(),
});
export type GuestLinksQuery = z.infer<typeof guestLinksQuery>;

const lastDay = z.iso.date().nullable().default(null);

/** A new link. There is one at a time for each household, for each side and for the whole wedding. */
export const guestLinkCreateRequest = z.discriminatedUnion("scope", [
  z.object({ scope: z.literal("household"), householdId: uuid, lastDay }).strict(),
  z.object({ scope: z.literal("side"), side: guestLinkSide, lastDay }).strict(),
  z.object({ scope: z.literal("wedding"), lastDay }).strict(),
]);
export type GuestLinkCreateRequest = z.output<typeof guestLinkCreateRequest>;
export type GuestLinkCreateInput = z.input<typeof guestLinkCreateRequest>;

/** Another last day, or null for the wedding's own. */
export const guestLinkUpdateRequest = z.object({ lastDay: z.iso.date().nullable() }).strict();
export type GuestLinkUpdateRequest = z.infer<typeof guestLinkUpdateRequest>;
