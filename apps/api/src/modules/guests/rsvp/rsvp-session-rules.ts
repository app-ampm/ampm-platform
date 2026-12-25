import { createHash, randomBytes } from "node:crypto";

import { rsvpSessionToken, type RsvpSessionRefusal } from "@ampm/core";

/*
 * A guest session's life (D-364): an opaque `rvs_` token of which only the SHA-256 is stored, sent as a Bearer and
 * kept in the page's own tab, so there is no cookie another site could make the browser send. It ends 2 hours after
 * the last press, or 12 after it began.
 */

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/** A guest session token's prefix, which the secret scanners and the log redactor know. */
export const GUEST_SESSION_PREFIX = "rvs_";
export const SESSION_IDLE_MS = 2 * HOUR_MS;
export const SESSION_TOTAL_MS = 12 * HOUR_MS;

export const hashGuestSession = (token: string): string =>
  createHash("sha256").update(token, "utf8").digest("hex");

/** A new session's token, answered once, and the hash that alone is stored. */
export function mintGuestSession(): { readonly token: string; readonly hash: string } {
  const token = `${GUEST_SESSION_PREFIX}${randomBytes(32).toString("base64url")}`;
  return { token, hash: hashGuestSession(token) };
}

/** The token of an `Authorization: Bearer rvs_…` header, or null for anything else. */
export function guestSessionTokenFrom(header: string | undefined): string | null {
  const [scheme, token, ...rest] = (header ?? "").split(" ");
  if (scheme?.toLowerCase() !== "bearer" || rest.length > 0) return null;
  const read = rsvpSessionToken.safeParse(token);
  return read.success ? read.data : null;
}

export interface SessionStanding {
  readonly startedAt: Date;
  readonly lastSeenAt: Date;
  readonly confirmedAt: Date | null;
  readonly endedAt: Date | null;
  /** Whether its link still opens, and its household is still on the list. */
  readonly isLinkOpen: boolean;
  readonly isHouseholdThere: boolean;
}

/**
 * Why a session is refused at `now`, or null when it may go on; every request asks. What no new try would mend comes
 * first, so the page goes straight to the one for a link that no longer works.
 */
export function guestSessionRefusal(
  session: SessionStanding,
  now: Date,
  { needsYes }: { readonly needsYes: boolean },
): RsvpSessionRefusal | null {
  if (!session.isLinkOpen) return "link_closed";
  if (!session.isHouseholdThere) return "household_gone";
  if (session.endedAt !== null) return "session_ended";
  const idle = now.getTime() - session.lastSeenAt.getTime();
  const total = now.getTime() - session.startedAt.getTime();
  if (idle >= SESSION_IDLE_MS || total >= SESSION_TOTAL_MS) return "session_expired";
  return needsYes && session.confirmedAt === null ? "not_confirmed" : null;
}

/** Whether a request writes down again that the session was seen: at most once a minute. */
export const needsSeen = (lastSeenAt: Date, now: Date): boolean =>
  now.getTime() - lastSeenAt.getTime() >= MINUTE_MS;
