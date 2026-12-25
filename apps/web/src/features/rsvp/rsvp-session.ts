import { rsvpSessionToken, type RsvpFound } from "@ampm/core";
import { z } from "zod";

import { keep, readKept, takeTabLink, type LinkHost, type SessionStore } from "@/lib/tab-link";

/*
 * What a guest's tab keeps (D-364): the link, the session and, in `rsvp-draft.ts`, the answers not sent yet. All of it
 * is in sessionStorage, so a refresh loses nothing (AC-26.2) and closing the tab leaves nothing behind.
 */

export const RSVP_LINK_KEY = "ampm.rsvp.link";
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
  takeTabLink(host, { key: RSVP_LINK_KEY, andForget: [RSVP_SESSION_KEY, RSVP_DRAFT_KEY] });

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
