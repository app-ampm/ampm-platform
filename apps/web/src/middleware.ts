import { NextResponse, type NextRequest } from "next/server";

import { TURNSTILE_ORIGIN } from "./components/bot-check/turnstile";
import { env } from "./env";
import { analytics } from "./features/analytics/analytics";

/** The API's origin (scheme://host:port) from NEXT_PUBLIC_API_URL, for connect-src and img-src. */
const API_ORIGIN = new URL(env.NEXT_PUBLIC_API_URL).origin;

/**
 * What is reached only by a link that carries a secret, with every page under it: the hotel information form
 * (D-175) and a wedding's guests (D-364, GR-01 to GR-09). next.config.ts names the same two.
 */
const PRIVATE_PATHS = ["/hotel-form", "/rsvp"] as const;

/**
 * Whether a path is one of the pages behind a private link, which send stricter headers than the site's.
 *
 * @example
 * isPrivatePath("/hotel-form/overview"); // true
 */
export function isPrivatePath(pathname: string): boolean {
  return PRIVATE_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/**
 * What those pages send besides the CSP (D-189 §8, HF-G10): no referrer at all, so no request from them
 * names them; no index, follow or archive, so no search engine keeps a page reached from a private link;
 * and no store, so no cache keeps a page with somebody's answers. next.config.ts leaves its site-wide
 * Referrer-Policy off these paths, so no value is sent twice.
 */
export const PRIVATE_PAGE_HEADERS: Readonly<Record<string, string>> = {
  "referrer-policy": "no-referrer",
  "x-robots-tag": "noindex, nofollow, noarchive",
  "cache-control": "no-store",
};

/**
 * The policy for one response. While the visit counter is on (D-243), `counterOrigin` is its origin:
 * script-src lets its script load and connect-src lets it report a visit. The pages behind a private link
 * never get it, so the counter can never run there.
 */
function contentSecurityPolicy(nonce: string, counterOrigin: string | null): string {
  const counter = counterOrigin === null ? "" : ` ${counterOrigin}`;
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${TURNSTILE_ORIGIN}${counter}`,
    `style-src 'self' 'unsafe-inline'`,
    // Photos the API serves through signed links: the hotel form's uploads (D-175) and the showcase
    // hotels' covers on the destination pages (D-241).
    `img-src 'self' data: blob: ${API_ORIGIN}`,
    `font-src 'self'`,
    // The enquiry form (PUB-06), the hotel form and the guests' pages post to the API, a different origin than the site in
    // development and under Caddy, so the API origin must be allowed or the browser blocks the fetch (C2).
    `connect-src 'self' ${API_ORIGIN}${counter}`,
    `frame-src ${TURNSTILE_ORIGIN}`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `frame-ancestors 'none'`,
    `form-action 'self'`,
  ].join("; ");
}

/**
 * A per-request nonce and a strict Content-Security-Policy with no inline scripts (security.md). Next
 * reads the nonce from the request's CSP header and stamps it on its own bootstrap scripts; the browser
 * enforces the same policy from the response header. `strict-dynamic` lets those nonced scripts load
 * what they need without an allow-list. Styles stay `unsafe-inline` (a style is not a script-XSS vector);
 * HSTS is Caddy's (infra.md).
 *
 * The site's bot check (the enquiry form, PUB-06; the hotel form's code; a guest's name) is Cloudflare Turnstile:
 * the form's own script adds Turnstile's script, which `strict-dynamic` trusts, and Turnstile's origin in
 * script-src covers browsers that do not know `strict-dynamic` (Cloudflare's CSP guidance). Its challenge
 * runs in an iframe from that origin, the only frame the site allows, and its requests are the iframe's
 * own, so connect-src does not name it. The pages behind a private link add PRIVATE_PAGE_HEADERS.
 */
export function middleware(request: NextRequest): NextResponse {
  const nonce = btoa(crypto.randomUUID());
  const isPrivate = isPrivatePath(request.nextUrl.pathname);
  const csp = contentSecurityPolicy(nonce, isPrivate ? null : (analytics?.origin ?? null));

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("content-security-policy", csp);
  if (isPrivate)
    for (const [name, value] of Object.entries(PRIVATE_PAGE_HEADERS))
      response.headers.set(name, value);
  return response;
}

export const config = {
  // Every page and route, but not Next's static assets or the image optimizer (they carry no scripts).
  matcher: [{ source: "/((?!_next/static|_next/image|favicon.ico).*)" }],
};
