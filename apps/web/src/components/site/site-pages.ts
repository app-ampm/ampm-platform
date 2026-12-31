import { reachableChannels } from "@/components/contact/contact-channels";
import { areInsightsReady } from "@/features/insights/articles";
import { isOurWorkReady } from "@/features/our-work/case-studies";

import {
  ABOUT_HREF,
  ACCESS_HREF,
  CLIENT_SIGN_IN_URL,
  DESTINATIONS_HREF,
  ENQUIRY_HREF,
  EXPERTISE_HREF,
  HOTEL_CONSULTANCY_HREF,
  HOW_IT_WORKS_HREF,
  INSIGHTS_HREF,
  OUR_WORK_HREF,
  VERSE_HREF,
  type SiteNavLink,
} from "./site-links";

/*
 * Which pages the bar, the phone menu and the footer list, in the boards' order (Main, AwMenu). Our Work and Insights
 * join them by themselves once they have something real to show. Read on the server and handed down, so the pages'
 * contents never reach the browser with the menu.
 */

const ABOUT: SiteNavLink = { href: ABOUT_HREF, label: "About" };
const HOTEL_CONSULTANCY: SiteNavLink = { href: HOTEL_CONSULTANCY_HREF, label: "Hotel Consultancy" };
const EXPERTISE: SiteNavLink = { href: EXPERTISE_HREF, label: "Our Expertise" };
const DESTINATIONS: SiteNavLink = { href: DESTINATIONS_HREF, label: "Destinations" };
const VERSE: SiteNavLink = { href: VERSE_HREF, label: "AMPMverse" };
const OUR_WORK: readonly SiteNavLink[] = isOurWorkReady
  ? [{ href: OUR_WORK_HREF, label: "Our Work" }]
  : [];
const INSIGHTS: readonly SiteNavLink[] = areInsightsReady
  ? [{ href: INSIGHTS_HREF, label: "Insights" }]
  : [];

/** The pages in the bar, from 1280. */
export const BAR_LINKS: readonly SiteNavLink[] = [
  ABOUT,
  HOTEL_CONSULTANCY,
  EXPERTISE,
  DESTINATIONS,
  ...OUR_WORK,
  VERSE,
  ...INSIGHTS,
];

/** The same in the phone's menu, where the services come first. */
export const MENU_LINKS: readonly SiteNavLink[] = [
  HOTEL_CONSULTANCY,
  EXPERTISE,
  DESTINATIONS,
  ...OUR_WORK,
  VERSE,
  ...INSIGHTS,
  ABOUT,
];

/** The footer's services; five of them are parts of one page. */
export const SERVICE_LINKS: readonly SiteNavLink[] = [
  HOTEL_CONSULTANCY,
  { href: `${EXPERTISE_HREF}#wedding-architecture`, label: "Wedding Architecture" },
  {
    href: `${EXPERTISE_HREF}#destination-wedding-management`,
    label: "Destination Wedding Management",
  },
  { href: `${EXPERTISE_HREF}#hospitality-management`, label: "Hospitality Management" },
  { href: `${EXPERTISE_HREF}#wedding-consultancy`, label: "Wedding Consultancy" },
  { href: `${EXPERTISE_HREF}#vendor-governance`, label: "Vendor Governance" },
];

export const COMPANY_LINKS: readonly SiteNavLink[] = [
  ABOUT,
  DESTINATIONS,
  ...OUR_WORK,
  ...INSIGHTS,
  { href: HOW_IT_WORKS_HREF, label: "How it works" },
];

/** What a client looks for: the way in, and AMPM's channels once they have an address. */
export const CLIENT_LINKS: readonly SiteNavLink[] = [
  VERSE,
  { href: ACCESS_HREF, label: "Ways to get access" },
  { href: CLIENT_SIGN_IN_URL, label: "Client login" },
  { href: ENQUIRY_HREF, label: "Contact" },
  ...reachableChannels().map(({ href, label }) => ({ href, label })),
];
