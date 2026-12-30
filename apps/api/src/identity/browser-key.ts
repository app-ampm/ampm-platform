import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingHttpHeaders } from "node:http";

import { errors } from "@ampm/core";

import type { VerifiedIdentity } from "./identity.types.js";

/**
 * The cookie a browser gets when somebody signs in with it (D-473). `__Host-` makes the browser keep it to this one
 * address and to https; no page can read it, only the browser itself sends it along.
 */
export const BROWSER_KEY_COOKIE = "__Host-ampm_browser";

const KEY = /^[A-Za-z0-9_-]{43}$/;
const DAY_SECONDS = 86_400;
/** Longer than any sign-in lasts, counted anew at every sign-in, so that a sign-in never outlives it. */
const KEPT_DAYS = 60;

/** Every browser says so by itself on a request that sends something, and no page can keep it from that; the app does not. */
export function isFromBrowser(headers: IncomingHttpHeaders): boolean {
  return (
    headers.origin !== undefined ||
    Object.keys(headers).some((name) => name.startsWith("sec-fetch-"))
  );
}

/** The key the browser sent back, or null: it has none yet, takes no cookies, or is the app on a phone. */
export function browserKeyOf(headers: IncomingHttpHeaders): string | null {
  for (const pair of (headers.cookie ?? "").split(";")) {
    const at = pair.indexOf("=");
    if (pair.slice(0, at).trim() !== BROWSER_KEY_COOKIE) continue;
    const key = pair.slice(at + 1).trim();
    return KEY.test(key) ? key : null;
  }
  return null;
}

/**
 * The `Set-Cookie` that gives a browser its key, or lets it keep the one it has: two people signed in in two tabs share
 * it, and neither signs the other out.
 *
 *   response.setHeader("set-cookie", browserKeyCookie(browserKeyOf(request.headers)));
 */
export function browserKeyCookie(kept: string | null): string {
  const key = kept ?? randomBytes(32).toString("base64url");
  const life = `Max-Age=${KEPT_DAYS * DAY_SECONDS}`;
  return `${BROWSER_KEY_COOKIE}=${key}; Path=/; ${life}; HttpOnly; Secure; SameSite=Strict`;
}

/** What a token carries of the key: enough to know it again, nothing to make it from. */
export function browserMark(key: string): string {
  return createHash("sha256").update(key).digest("base64url");
}

/**
 * Refuses a token that was made for another browser. One made for none passes: the phone app's, whose token the phone
 * keeps safe itself, and that of a browser which takes no cookies.
 *
 *   requireSameBrowser(verified, request.headers);
 */
export function requireSameBrowser(
  { browserMark: made }: Pick<VerifiedIdentity, "browserMark">,
  headers: IncomingHttpHeaders,
): void {
  if (made === null) return;
  const key = browserKeyOf(headers);
  const here = Buffer.from(key === null ? "" : browserMark(key));
  const wanted = Buffer.from(made);
  if (here.length !== wanted.length || !timingSafeEqual(here, wanted))
    throw errors.unauthenticated();
}
