import { PORTAL_ADDRESS } from "@/portal-address";

/** A page of the site in the top navigation, the phone menu and the footer. */
export interface SiteNavLink {
  readonly href: string;
  readonly label: string;
}

/** The contact page's enquiry form (PUB-06): "Start a conversation", the gold action of the site. */
export const ENQUIRY_HREF = "/contact";
/** The contact page opened on its demo request (PUB-06). */
export const DEMO_HREF = "/contact?type=demo";
/** Where "message AMPM" leads: there is no live chat on the site, so it opens the contact page. */
export const CHAT_HREF = "/contact#chat";
export const ABOUT_HREF = "/about";
export const HOTEL_CONSULTANCY_HREF = "/hotel-consultancy";
export const EXPERTISE_HREF = "/expertise";
export const DESTINATIONS_HREF = "/destinations";
export const VERSE_HREF = "/ampmverse";
export const HOW_IT_WORKS_HREF = "/how-it-works";
export const ACCESS_HREF = "/access";
export const OUR_WORK_HREF = "/our-work";
export const INSIGHTS_HREF = "/insights";
/**
 * The privacy notice, the terms of use and the refund page: their own pages, showing the version the
 * Super Admin published (D-242). Until then privacy and terms hold a placeholder line and the refund
 * page states the no-refund rule (Q3).
 */
export const PRIVACY_HREF = "/privacy";
export const TERMS_HREF = "/terms";
export const REFUNDS_HREF = "/refunds";
/**
 * AMPM's Instagram profile. The design package does not give its address yet, so the footer leaves
 * Instagram out until this holds it (a guessed handle would send visitors to someone else).
 */
export const INSTAGRAM_URL: string | null = null;

/**
 * An address in the client portal (the Expo web export, its own origin), keeping any path the base
 * carries: `portalUrl("/sign-in")` is `http://localhost:8082/sign-in` by default.
 */
export function portalUrl(path: string, base: string = PORTAL_ADDRESS): string {
  return `${base.replace(/\/+$/, "")}${path}`;
}

/** "Client login": the portal's sign-in screen (AUTH-06). AMPM opens every account; the demo opens by itself (D-442). */
export const CLIENT_SIGN_IN_URL = portalUrl("/sign-in");

/** Whether a nav link is the page on screen (its own page or one beneath it). */
export function isCurrentPath(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}
