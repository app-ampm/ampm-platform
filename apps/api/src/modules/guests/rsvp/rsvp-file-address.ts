import { createHmac, timingSafeEqual } from "node:crypto";

import type { RsvpFileRequest } from "@ampm/core";

import type { KeyRing } from "../../../identity/key-ring.js";

/*
 * The address of a guest's file (GR-07, D-369). A phone's calendar and a PDF viewer open a plain address, with no
 * session to send along, so AMPM signs one: it names the session, holds for 15 minutes and opens that one file. Nothing
 * is stored, and the file is made anew each time it is opened.
 */

/** How long an address opens (security.md: 15 minutes). */
export const RSVP_FILE_TTL_MS = 15 * 60 * 1000;

type As = RsvpFileRequest["as"];
const ENDINGS = { calendar: "ics", pdf: "pdf" } as const satisfies Record<As, string>;

export const RSVP_FILE = /^([0-9a-f-]{36})\.(\d{13})\.([A-Za-z0-9_-]{43})\.(ics|pdf)$/;

/** Which file of whose session, and until when its address opens. */
export interface RsvpFileAddress {
  readonly sessionId: string;
  readonly as: As;
  readonly until: Date;
}

const signatureOf = (key: Buffer, sessionId: string, until: string, ending: string): Buffer =>
  createHmac("sha256", key).update(`guest-file:${sessionId}:${until}:${ending}`).digest();

/**
 * A file's name as its address carries it.
 *
 * @example
 * signRsvpFile({ sessionId, as: "calendar", until }, keys.guestLinks); // "0192….1798….kJ8….ics"
 */
export function signRsvpFile({ sessionId, as, until }: RsvpFileAddress, keys: KeyRing): string {
  const at = String(until.getTime());
  const signature = signatureOf(keys.current, sessionId, at, ENDINGS[as]).toString("base64url");
  return `${sessionId}.${at}.${signature}.${ENDINGS[as]}`;
}

/** What a name stands for; null when AMPM did not sign it, or its time is over. */
export function readRsvpFile(name: string, keys: KeyRing, now: Date): RsvpFileAddress | null {
  const [, sessionId, at, signature, ending] = RSVP_FILE.exec(name) ?? [];
  if (!sessionId || !at || !signature || !ending) return null;
  const given = Buffer.from(signature, "base64url");
  const isSigned = keys.all.some(({ key }) =>
    timingSafeEqual(signatureOf(key, sessionId, at, ending), given),
  );
  const until = new Date(Number(at));
  if (!isSigned || until <= now) return null;
  return { sessionId, as: ending === "ics" ? "calendar" : "pdf", until };
}
