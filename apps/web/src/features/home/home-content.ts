import { EXPERTISE_HREF, HOTEL_CONSULTANCY_HREF } from "@/components/site";

import type { ServiceIconName } from "./service-icon";

/*
 * The home page's lists (PUB-01, the board Main). The board also shows a case study and three articles: they join the
 * page by themselves once AMPM has real ones. There is no count of hotels here or on How it works: it would have to match
 * what the catalogue really holds.
 */

export interface HomeService {
  readonly icon: ServiceIconName;
  /** The name in two lines, as it stands under its icon. */
  readonly lines: readonly [string, string];
  readonly href: string;
}

/** The six services in the strip under the photograph. */
export const HOME_SERVICES: readonly HomeService[] = [
  { icon: "property", lines: ["Hotel Consultancy", "& Selection"], href: HOTEL_CONSULTANCY_HREF },
  {
    icon: "layers",
    lines: ["Wedding", "Architecture"],
    href: `${EXPERTISE_HREF}#wedding-architecture`,
  },
  {
    icon: "place",
    lines: ["Destination Wedding", "Management"],
    href: `${EXPERTISE_HREF}#destination-wedding-management`,
  },
  {
    icon: "bell",
    lines: ["Hospitality", "Management"],
    href: `${EXPERTISE_HREF}#hospitality-management`,
  },
  {
    icon: "advice",
    lines: ["Wedding", "Consultancy"],
    href: `${EXPERTISE_HREF}#wedding-consultancy`,
  },
  {
    icon: "box",
    lines: ["Vendor Governance", "& Production"],
    href: `${EXPERTISE_HREF}#vendor-governance`,
  },
];

/** What the hotel consultancy looks into, and what each covers. */
export const PROPERTY_QUESTIONS: readonly (readonly [string, string])[] = [
  ["Accommodation & Room Inventory", "Rooms, categories, holds"],
  ["Venue Capacity & Event Suitability", "Lawn, court, ballroom"],
  ["Commercials & Buyout Analysis", "Rates, minimums, terms"],
  ["Location, Access & Logistics", "Airport, roads, transfers"],
  ["Property Feasibility & Recommendation", "One clear answer"],
];

/** How many of the public destinations (name order, D-241) the home page shows, the first one larger. */
export const HOME_DESTINATION_COUNT = 4;

export const HOME_COPY = {
  company: "The wedding intelligence company",
  /** A sentence to a line, wherever a line has room for one. */
  title: ["Beyond Planning.", "Into Architecture."],
  lead: "A wedding architecture, hotel consultancy and destination management company that brings strategy, property intelligence, hospitality and flawless execution together.",
  discover: "Discover AMPM",
  exploreConsultancy: "Explore hotel consultancy",
  services: "What we do",
  propertyTitle: "The right property for the right celebration.",
  propertyText:
    "Hotel Consultancy & Selection is a service of its own. We take a strategic, data-driven approach to the hotel and venue, with complete analysis, feasibility and commercial guidance.",
  verseTitle: "Plan. Compare. Collaborate. Execute.",
  verseText:
    "Our private wedding intelligence platform. Secure and invitation-only, it is where clients evaluate hotels, plan events, manage hospitality, track budgets and work with the AMPM team in real time.",
  exploreVerse: "Explore AMPMverse",
  clientLogin: "Client login",
  destinationsTitle: "Curated destinations. Considered decisions.",
  exploreDestinations: "Explore destinations",
  workTitle: "Real celebrations. Structured excellence.",
  workText: "Each case study sets out the challenge, the strategy, the execution and the result.",
  exploreWork: "Explore case studies",
  insights: "Insights",
  startTitle: "Start a conversation.",
  startText:
    "Tell us what you know today. Rough dates and a destination are enough; a consultant will call to fill in the rest.",
  destination: "Destination",
  guests: "Guest count",
  dateFrom: "From, if you know",
  dateTo: "To",
  request: "Request a consultation",
  requestNote: "Next, your name and how to reach you.",
  demo: "Or look around first, with the free demo",
} as const;
