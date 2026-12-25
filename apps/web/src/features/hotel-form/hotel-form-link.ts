import { hotelFormSessionToken } from "@ampm/core";

import { keep, readKept, takeTabLink, type LinkHost, type SessionStore } from "@/lib/tab-link";

export { browserLinkHost, linkFromHash } from "@/lib/tab-link";
export type { LinkHost, SessionStore } from "@/lib/tab-link";

/*
 * The hotel form's link and session in the browser (D-189 §5, §8; plan §4.2): the link as every such link is
 * handled (lib/tab-link.ts), sent only in POST bodies, and the form's session token kept beside it, which
 * goes only in the Bearer header.
 */

/** The keys of the tab's link and session in sessionStorage. */
export const LINK_KEY = "ampm.hotel-form.link";
export const SESSION_KEY = "ampm.hotel-form.session";

/**
 * The form's link this tab opens (`takeTabLink`); a different link than the one kept drops the old link's
 * session.
 *
 *   const secret = takeLink(browserLinkHost());
 */
export function takeLink(host: LinkHost): string | null {
  return takeTabLink(host, { key: LINK_KEY, andForget: [SESSION_KEY] });
}

/** The tab's form session, when one is kept and reads as a session token. */
export function storedSession(storage: SessionStore | null): string | null {
  const kept = readKept(storage, SESSION_KEY);
  return kept !== null && hotelFormSessionToken.safeParse(kept).success ? kept : null;
}

/** Keeps the session a code opened, for this tab only. */
export function keepSession(storage: SessionStore | null, sessionToken: string): void {
  keep(storage, SESSION_KEY, sessionToken);
}

/** Forgets the tab's session: signed out, ended or refused. */
export function forgetSession(storage: SessionStore | null): void {
  keep(storage, SESSION_KEY, null);
}
