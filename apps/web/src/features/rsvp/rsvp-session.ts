import { codeChannel, rsvpSessionToken, type RsvpCodeSent, type RsvpFound } from "@ampm/core";
import { z } from "zod";

import { keep, readKept, takeTabLink, type LinkHost, type SessionStore } from "@/lib/tab-link";

/*
 * What a guest's tab keeps (D-364): the link, the session and, in `rsvp-draft.ts`, the answers not sent yet. All of it
 * is in sessionStorage, so a refresh loses nothing (AC-26.2) and closing the tab leaves nothing behind.
 */

export const RSVP_LINK_KEY = "ampm.rsvp.link";
export const RSVP_CODE_KEY = "ampm.rsvp.code";
export const RSVP_SESSION_KEY = "ampm.rsvp.session";
export const RSVP_DRAFT_KEY = "ampm.rsvp.draft";

const keptSession = z.object({
  token: rsvpSessionToken,
  /** The household as it was found: its name and how many it is. */
  household: z.object({ name: z.string(), guests: z.number() }),
  /** Whether they said it is theirs. */
  isConfirmed: z.boolean(),
});
export type KeptSession = z.infer<typeof keptSession>;

/** The link this tab opens; another one than before forgets the household and the answers of the old one. */
export const takeRsvpLink = (host: LinkHost): string | null =>
  takeTabLink(host, {
    key: RSVP_LINK_KEY,
    andForget: [RSVP_CODE_KEY, RSVP_SESSION_KEY, RSVP_DRAFT_KEY],
  });

/**
 * A value the tab keeps as JSON, or null when there is none or it doesn't read as `schema`.
 *
 * @example
 * const session = readJson(storage, RSVP_SESSION_KEY, keptSession);
 */
export function readJson<T>(
  storage: SessionStore | null,
  key: string,
  schema: z.ZodType<T>,
): T | null {
  try {
    const kept = schema.safeParse(JSON.parse(readKept(storage, key) ?? "null"));
    return kept.success ? kept.data : null;
  } catch {
    return null;
  }
}

export const readSession = (storage: SessionStore | null): KeptSession | null =>
  readJson(storage, RSVP_SESSION_KEY, keptSession);

export function keepSession(storage: SessionStore | null, session: KeptSession | null): void {
  keep(storage, RSVP_SESSION_KEY, session === null ? null : JSON.stringify(session));
}

/** The session of a household that was just found. */
export const sessionOf = ({ sessionToken, household }: RsvpFound): KeptSession => ({
  token: sessionToken,
  household,
  isConfirmed: false,
});

const keptCode = z.object({
  /** What goes back with the code. */
  ticket: z.string(),
  /** The number they typed, and how codes travel to such a one. */
  phone: z.string(),
  by: z.array(codeChannel),
  /** When the code stops working, on this device's clock. */
  endsAt: z.number(),
});
/** A code on its way. A phone may load the page again while they read the message, and must still ask for it. */
export type KeptCode = z.infer<typeof keptCode>;

/** The code that was sent to a number, as the tab keeps it. */
export const codeOf = (
  { ticket, by, expiresInSeconds }: RsvpCodeSent,
  phone: string,
  now: number,
): KeptCode => ({ ticket, phone, by, endsAt: now + expiresInSeconds * 1000 });

/** The code the tab waits for; one that has stopped working is asked for again. */
export function readCode(storage: SessionStore | null, now: number): KeptCode | null {
  const code = readJson(storage, RSVP_CODE_KEY, keptCode);
  return code !== null && code.endsAt > now ? code : null;
}

export function keepCode(storage: SessionStore | null, code: KeptCode | null): void {
  keep(storage, RSVP_CODE_KEY, code === null ? null : JSON.stringify(code));
}
