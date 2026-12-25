import { z } from "zod";

import { cursorQuery, isoDateTime, page, storableText, uuid } from "./common";
import { guestLinkScope, guestLinkSide } from "./guest-links";

/*
 * What guests need the RSVP team for (module J, TW-57, D-364): somebody whose name and number did not match the list,
 * and somebody whose link no longer opens. Nobody here is on the list, or counted, until the team says who they are.
 */

/** `match`: we could not find them. `new_link`: their link has stopped working. */
export const guestHelpKind = z.enum(["match", "new_link"]);
export type GuestHelpKind = z.infer<typeof guestHelpKind>;

export const guestHelpStatus = z.enum(["open", "resolved", "closed"]);
export type GuestHelpStatus = z.infer<typeof guestHelpStatus>;

const householdNamed = z.object({ id: uuid, name: z.string() }).strict();

export const guestHelpItem = z
  .object({
    id: uuid,
    kind: guestHelpKind,
    status: guestHelpStatus,
    /** What they wrote, and the link they came from. */
    name: z.string(),
    phone: z.string(),
    link: z.object({ scope: guestLinkScope, side: guestLinkSide.nullable() }).strict(),
    /** Households with this number, or with somebody of this name, for the team to look at. */
    maybe: z.array(householdNamed),
    /** Who they are, once the team said so. */
    household: householdNamed.nullable(),
    /** What the team wrote when it closed this without a household. */
    note: z.string().nullable(),
    resolvedAt: isoDateTime.nullable(),
    /** How often they asked, the first time included. */
    timesAsked: z.number().int(),
    createdAt: isoDateTime,
  })
  .strict();
export type GuestHelpItem = z.infer<typeof guestHelpItem>;

/** The open ones first asked come first; the settled ones, the newest first. */
export const guestHelpPage = page(guestHelpItem);
export type GuestHelpPage = z.infer<typeof guestHelpPage>;

export const guestHelpQuery = cursorQuery.extend({
  status: guestHelpStatus.default("open"),
  kind: guestHelpKind.optional(),
});
export type GuestHelpQuery = z.infer<typeof guestHelpQuery>;

/** They are this household: from then on their name and number open it. */
export const guestHelpMatchRequest = z.object({ householdId: uuid }).strict();
export type GuestHelpMatchRequest = z.infer<typeof guestHelpMatchRequest>;

export const GUEST_HELP_NOTE_MAX = 1000;
/** Nobody on the list: closed, with why. */
export const guestHelpCloseRequest = z
  .object({ note: storableText().min(1, "Write why").max(GUEST_HELP_NOTE_MAX) })
  .strict();
export type GuestHelpCloseRequest = z.infer<typeof guestHelpCloseRequest>;
