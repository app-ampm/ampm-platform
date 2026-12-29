import { z } from "zod";

import { normaliseHotelPhone } from "../hotel-phone";
import { isoDateTime, storableText, uuid } from "./common";
import { guestLinkScope, guestLinkSide } from "./guest-links";
import { dietaryPreference, guestAgeBand, guestFunction, GUEST_PHONE_REFUSAL } from "./guests";
import { householdLanguage } from "./households";
import { rsvpKnownIdentity } from "./rsvp-identity";
import { rsvpKnownRooms, rsvpKnownTravel } from "./rsvp-travel";
import { codeSent, totpCode } from "./sign-in";

/*
 * What a guest's page sends to `/rsvp` and gets back (GR-01, GR-02 and GR-08, D-364). A guest never signs in: the
 * link's secret, sent in the body only, and then a short session are the keys. A link that many hold opens a household
 * with a code, which goes to the number or the email AMPM has for it; whoever gives a name and a number is told the same,
 * whether or not they are on the list, so nobody learns who is invited. The refusals are in `rsvp-refusals.ts`.
 */

/** The bot check's actions: looking for an invitation, and asking for a new link. */
export const RSVP_FIND_ACTION = "rsvp_find";
export const RSVP_NEW_LINK_ACTION = "rsvp_new_link";

export const RSVP_NAME_MAX = 120;

/** The link's secret (`rvl_…`, from the address's `#k=`). A mangled one is `unknown`, not a 400. */
export const rsvpLinkToken = z.string().min(1).max(128);

/** A guest session's token: `rvs_` and the base64url of 32 random bytes, sent as the Bearer. */
export const rsvpSessionToken = z.string().regex(/^rvs_[A-Za-z0-9_-]{43}$/);

/**
 * Where a link stands. `expired`: its last day is over. `stopped`: it was replaced. `over`: the wedding is closed.
 * `unknown`: no such link.
 */
export const rsvpLinkState = z.enum(["open", "expired", "stopped", "over", "unknown"]);
export type RsvpLinkState = z.infer<typeof rsvpLinkState>;

/** The wedding on the page a link opens. */
export const rsvpWedding = z
  .object({
    /** "Ananya & Kabir". */
    name: z.string(),
    dateFrom: z.iso.date(),
    dateTo: z.iso.date(),
    hotel: z.string().nullable(),
    city: z.string().nullable(),
    /** The last day to answer. */
    replyBy: z.iso.date().nullable(),
    /** Whether its page has a step for how they travel, or for the room they need. */
    asksTravel: z.boolean(),
    asksRooms: z.boolean(),
  })
  .strict();
export type RsvpWedding = z.infer<typeof rsvpWedding>;

/** Whom a guest rings, and when somebody answers. */
export const rsvpContact = z.object({ phone: z.string(), hours: z.string().nullable() }).strict();
export type RsvpContact = z.infer<typeof rsvpContact>;

export const rsvpOpenRequest = z.object({ token: rsvpLinkToken }).strict();
export type RsvpOpenRequest = z.infer<typeof rsvpOpenRequest>;

/** `POST /rsvp/open`. Only an open link says whose wedding it is, and none says whose household. */
export const rsvpOpenAnswer = z
  .object({
    state: rsvpLinkState,
    scope: guestLinkScope.nullable(),
    side: guestLinkSide.nullable(),
    /** What the household reads, on a link of its own; a link that many hold has none. */
    language: householdLanguage.nullable(),
    wedding: rsvpWedding.nullable(),
    contact: rsvpContact.nullable(),
  })
  .strict();
export type RsvpOpenAnswer = z.infer<typeof rsvpOpenAnswer>;

/** A mobile or a landline of any country in E.164, India's without +91. */
const phone = z
  .string()
  .max(64, GUEST_PHONE_REFUSAL)
  .transform((text, ctx) => {
    const read = normaliseHotelPhone(text);
    if (read !== null) return read;
    ctx.addIssue({ code: "custom", message: GUEST_PHONE_REFUSAL });
    return z.NEVER;
  });

export const RSVP_NAME_REFUSAL = "Enter your name";
export const RSVP_LONG_NAME_REFUSAL = "Use a shorter name";
const whoTheyAre = {
  name: storableText()
    .max(RSVP_NAME_MAX, RSVP_LONG_NAME_REFUSAL)
    // A name is compared by its letters, so one without any would be the same as every other such.
    .regex(/\p{L}/u, RSVP_NAME_REFUSAL),
  phone,
};
const botToken = z.string().max(4096).optional();

/** `POST /rsvp/start`: a household's own link, which needs no name. */
export const rsvpStartRequest = rsvpOpenRequest;

/** `POST /rsvp/find`: who somebody is, on a side's link or the wedding's. */
export const rsvpFindRequest = z.object({ token: rsvpLinkToken, ...whoTheyAre, botToken }).strict();
export type RsvpFindRequest = z.output<typeof rsvpFindRequest>;
export type RsvpFindRequestInput = z.input<typeof rsvpFindRequest>;

/** `POST /rsvp/new-link`: a guest whose link no longer opens asks the team for another. */
export const rsvpNewLinkRequest = rsvpFindRequest;

/**
 * What `find` answers whoever asks: a code is on its way, if this name and number are on the list. `by` is how codes
 * travel to such a number, and says nothing of this one. The ticket goes back with the code, and means nothing to the page.
 */
export const rsvpCodeSent = codeSent.extend({ ticket: z.string().min(1) }).strict();
export type RsvpCodeSent = z.infer<typeof rsvpCodeSent>;

const ticket = z.string().min(1).max(2048);

/** `POST /rsvp/code`: the code they were sent. It opens their household. */
export const rsvpCodeRequest = z.object({ token: rsvpLinkToken, ticket, code: totpCode }).strict();
export type RsvpCodeRequest = z.infer<typeof rsvpCodeRequest>;

/** `POST /rsvp/no-code`: none came, so the RSVP team confirms the invitation instead. */
export const rsvpNoCodeRequest = z.object({ token: rsvpLinkToken, ticket }).strict();
export type RsvpNoCodeRequest = z.infer<typeof rsvpNoCodeRequest>;

/** A household by its name and how many it is, for "Is this you?", and the session that waits for the yes. */
export const rsvpFound = z
  .object({
    result: z.literal("found"),
    sessionToken: z.string(),
    household: z.object({ name: z.string(), guests: z.number().int() }).strict(),
  })
  .strict();
export type RsvpFound = z.infer<typeof rsvpFound>;

/** The RSVP team has their name and number, and confirms the invitation themselves. */
export const rsvpHeld = z.object({ result: z.literal("held") }).strict();
export type RsvpHeld = z.infer<typeof rsvpHeld>;

/** `POST /rsvp/not-us`: the household shown is not theirs, and who they are instead. It ends the session. */
export const rsvpNotUsRequest = z.object({ ...whoTheyAre, botToken }).strict();
export type RsvpNotUsRequest = z.output<typeof rsvpNotUsRequest>;
export type RsvpNotUsRequestInput = z.input<typeof rsvpNotUsRequest>;

/** One person of the household as its own page shows them: no phone, no email and no note. */
export const rsvpGuest = z
  .object({
    id: uuid,
    firstName: z.string(),
    lastName: z.string().nullable(),
    ageBand: guestAgeBand,
    /** What AMPM knows of their food; the page begins with it. */
    dietaryPreference: dietaryPreference.nullable(),
    /** The functions they are asked to, of `functions`; null is not answered yet. */
    answers: z.array(z.object({ functionId: uuid, isComing: z.boolean().nullable() }).strict()),
  })
  .strict();
export type RsvpGuest = z.infer<typeof rsvpGuest>;

/** `GET /rsvp/household`, once they said it is them. */
export const rsvpHousehold = z
  .object({
    name: z.string(),
    /** The main contact first, then in the order they were added. */
    guests: z.array(rsvpGuest),
    /** The functions anybody here is asked to, the soonest first. */
    functions: z.array(guestFunction.extend({ startTime: z.string().nullable() }).strict()),
    /** How many people the household may still add by itself. */
    mayAdd: z.number().int(),
    /** Whether AMPM has an email address of its main contact, to answer to. */
    canEmail: z.boolean(),
    /** Whether it said yes to messages on WhatsApp; null when AMPM has no number of its main contact to write to. */
    takesWhatsapp: z.boolean().nullable(),
    /** When they sent their reply. From then on only the RSVP team changes it (AC-10.13). */
    sentAt: isoDateTime.nullable(),
    travel: rsvpKnownTravel.nullable(),
    rooms: rsvpKnownRooms.nullable(),
    /** Who is asked for an identity document; null before the reply, and where the wedding asks for none. */
    identity: z.array(rsvpKnownIdentity).nullable(),
    wedding: rsvpWedding,
    contact: rsvpContact.nullable(),
  })
  .strict();
export type RsvpHousehold = z.infer<typeof rsvpHousehold>;
