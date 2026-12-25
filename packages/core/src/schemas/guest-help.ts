import { z } from "zod";

import { cursorQuery, isoDateTime, optionalText, page, storableText, uuid } from "./common";
import { guestLinkScope, guestLinkSide } from "./guest-links";
import { guestSide } from "./guests";

/*
 * What guests need the RSVP team for (module J, TW-57, D-364, D-365): somebody whose name and number did not match the
 * list, and somebody whose link no longer opens, who are not counted until the team says who they are; and a household
 * that wants its reply changed, or asks something.
 */

/**
 * `match`: we could not find them. `new_link`: their link has stopped working. `correction`: their reply is sent and
 * something has changed. `question`: they ask something before they reply.
 */
export const guestHelpKind = z.enum(["match", "new_link", "correction", "question"]);
export type GuestHelpKind = z.infer<typeof guestHelpKind>;

/** How a household would like to hear back. */
export const guestAnswerBy = z.enum(["whatsapp", "call", "email"]);
export type GuestAnswerBy = z.infer<typeof guestAnswerBy>;

export const GUEST_MESSAGE_MAX = 1_000;

export const guestHelpStatus = z.enum(["open", "resolved", "closed"]);
export type GuestHelpStatus = z.infer<typeof guestHelpStatus>;

/** `open`: waiting for the team. `yours`: those of them the reader has. `settled`: done, or closed. */
export const guestHelpView = z.enum(["open", "yours", "settled"]);
export type GuestHelpView = z.infer<typeof guestHelpView>;

const named = z.object({ id: uuid, name: z.string() }).strict();

/** A household somebody could be of: two families often have one name, so it says who of it is like them. */
export const guestHelpMaybe = named.extend({
  side: guestSide,
  people: z.number().int(),
  /** The one with the same number, or the same name. */
  guest: z.string(),
  hasNumber: z.boolean(),
});
export type GuestHelpMaybe = z.infer<typeof guestHelpMaybe>;

export const guestHelpItem = z
  .object({
    id: uuid,
    kind: guestHelpKind,
    status: guestHelpStatus,
    /** Who they say they are; of a household that is known, its main contact as the list has them. */
    name: z.string(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
    /** What a household that is known wrote, and how it would like to hear back. */
    message: z.string().nullable(),
    answerBy: guestAnswerBy.nullable(),
    /** The link they came from. */
    link: z.object({ scope: guestLinkScope, side: guestLinkSide.nullable() }).strict(),
    /** Households with this number, or with somebody of this name, for the team to look at. */
    maybe: z.array(guestHelpMaybe),
    /** Whose it is: of somebody we could not find, once the team said so. */
    household: named.nullable(),
    /** Who of the team has it; null while nobody does. */
    takenBy: named.nullable(),
    /** What the team wrote when it settled this. */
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
  view: guestHelpView.default("open"),
  kind: guestHelpKind.optional(),
});
export type GuestHelpQuery = z.infer<typeof guestHelpQuery>;

/** How many wait on one wedding, and how many of those the reader has. */
export const guestHelpCounts = z
  .object({ open: z.number().int(), yours: z.number().int() })
  .strict();
export type GuestHelpCounts = z.infer<typeof guestHelpCounts>;

/** Whom one can be given to, those on the wedding first. */
export const guestHelpPeople = z
  .object({ items: z.array(named.extend({ isOnTeam: z.boolean() })) })
  .strict();
export type GuestHelpPeople = z.infer<typeof guestHelpPeople>;

/** Whose it is from now on. */
export const guestHelpGiveRequest = z.object({ userId: uuid }).strict();
export type GuestHelpGiveRequest = z.infer<typeof guestHelpGiveRequest>;

/** They are this household: from then on their name and number open it. */
export const guestHelpMatchRequest = z.object({ householdId: uuid }).strict();
export type GuestHelpMatchRequest = z.infer<typeof guestHelpMatchRequest>;

export const GUEST_HELP_NOTE_MAX = 1000;
/** What a household asked is done, with a note for the team if there is anything to say. */
export const guestHelpSortRequest = z
  .object({ note: optionalText(GUEST_HELP_NOTE_MAX).default(null) })
  .strict();
export type GuestHelpSortRequest = z.output<typeof guestHelpSortRequest>;

/** Nobody on the list: closed, with why. */
export const guestHelpCloseRequest = z
  .object({ note: storableText().min(1, "Write why").max(GUEST_HELP_NOTE_MAX) })
  .strict();
export type GuestHelpCloseRequest = z.infer<typeof guestHelpCloseRequest>;
