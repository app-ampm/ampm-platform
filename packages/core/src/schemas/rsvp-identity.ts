import { z } from "zod";

import { uuid } from "./common";
import { identityDocumentRequest } from "./identity-documents";

/*
 * What a guest's own page says and sends of an identity document (AC-10.9, D-393). It asks the grown-ups who come, once
 * their reply is in and only where the wedding needs one; each sends one once; and all it ever reads back is that AMPM
 * has it. What it is, its number and its picture never come back to the page.
 */

/** One grown-up of the household who comes, and whether AMPM has their document, from them or from the team. */
export const rsvpKnownIdentity = z.object({ guestId: uuid, isReceived: z.boolean() }).strict();
export type RsvpKnownIdentity = z.infer<typeof rsvpKnownIdentity>;

/** `POST /rsvp/identity`: whose, and what it is. Its picture follows, to the id this answers with. */
export const rsvpIdentityRequest = z
  .object({
    guestId: uuid,
    /** The privacy notice the page showed when they agreed (AC-27.1). */
    noticeVersion: z.string().min(1).max(40),
    document: identityDocumentRequest,
  })
  .strict();
export type RsvpIdentityRequest = z.output<typeof rsvpIdentityRequest>;
export type RsvpIdentityRequestInput = z.input<typeof rsvpIdentityRequest>;
