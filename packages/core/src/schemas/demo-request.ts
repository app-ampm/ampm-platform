import { z } from "zod";

import { uuid } from "./common.js";
import { leadEnquiryRequest } from "./leads.js";
import { codeSent, totpCode } from "./sign-in.js";

/*
 * Asking for the demo on the public website (Flow 1, D-442). The form saves a lead at once, sends one code to the
 * mobile and the email it was given, and opens the demo as soon as the code comes back right: nobody at AMPM has to do
 * anything first. Public and anonymous, so no answer here says whether an address already belongs to somebody until the
 * code sent to it was typed.
 */

/**
 * The website's enquiry form with the demo asked for. `replaces` names this visitor's own request of a moment ago, whose
 * code they never typed: a corrected number or email then changes that lead instead of leaving two.
 */
export const demoRequest = leadEnquiryRequest.safeExtend({ replaces: uuid.optional() });
export type DemoRequest = z.infer<typeof demoRequest>;
/** What the form sends: `consentMarketing` may be left out. */
export type DemoRequestInput = z.input<typeof demoRequest>;

/** The code is on its way: which request it is for, and how it travels (`by`). */
export const demoCodeSent = codeSent.extend({ requestId: uuid });
export type DemoCodeSent = z.infer<typeof demoCodeSent>;

/** The code they typed. */
export const demoCodeRequest = z.object({ code: totpCode }).strict();
export type DemoCodeRequest = z.infer<typeof demoCodeRequest>;

/**
 * What the right code led to:
 * - `open`: the demo is open, and `entry` signs them in to it once, within a few minutes;
 * - `client`: the addresses are a client's, who signs in as they always do;
 * - `ended`: AMPM closed this person's demo, and will ring them.
 */
export const demoOpened = z.discriminatedUnion("outcome", [
  z.object({ outcome: z.literal("open"), entry: z.string().min(1) }),
  z.object({ outcome: z.literal("client") }),
  z.object({ outcome: z.literal("ended") }),
]);
export type DemoOpened = z.infer<typeof demoOpened>;

/** The website's one-time entry to a demo, exchanged for a session (answered with a `signInGrant`). */
export const demoEntryRequest = z.object({ entry: z.string().min(1).max(256) }).strict();
export type DemoEntryRequest = z.infer<typeof demoEntryRequest>;

/** The refusals the demo form shows, raised with these exact messages. */
export const DEMO_REQUEST_ERRORS = {
  /** 401: wrong, replaced, expired or out of tries; the one message for all of them. */
  invalidCode: "That code didn't work or has expired. Check it, or ask for a new one.",
  /** 409: this request has had all its codes, or was finished: they start again from the form. */
  startAgain: "This request can't be used any more. Please fill in the form again.",
  /** 429: another code was asked for too soon after the last one. */
  tooSoon: "Please wait a few seconds before asking for another code.",
  /** 429: too many codes for this number or email in the last hour or day. */
  tooMany: "Too many codes for this number or email. Please try again later.",
  /** 400, on the email: only a mobile was given, and no code can reach it now. */
  emailNeeded:
    "We can't send a code to this mobile right now. Add your email and we'll send it there.",
  /** 503: the limits cannot be counted or the code cannot be sent, so nothing is sent. */
  unavailable: "We can't send codes right now. Please try again in a few minutes.",
} as const;
