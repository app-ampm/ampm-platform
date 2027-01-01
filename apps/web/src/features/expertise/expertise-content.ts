/*
 * The words of the five services (the board AsExpertise; PUB-03). Each has its own place on the page, which the homepage,
 * the footer and the row under the opening lead to.
 */

/** A service's place on the page, as the site's links name it (`/expertise#hospitality-management`). */
export const SERVICE_IDS = {
  architecture: "wedding-architecture",
  destination: "destination-wedding-management",
  hospitality: "hospitality-management",
  consultancy: "wedding-consultancy",
  vendors: "vendor-governance",
} as const;

export type ServiceKey = keyof typeof SERVICE_IDS;

export interface Service {
  readonly key: ServiceKey;
  readonly name: string;
  readonly text: string;
  readonly covers: readonly string[];
}

export const SERVICES = {
  architecture: {
    key: "architecture",
    name: "Wedding Architecture",
    text: "The structure of the celebration: how many functions, in which order, in which venue, and what each one needs to work.",
    covers: [
      "Function plan and running order",
      "Venue and seating layouts",
      "Design direction and approvals",
    ],
  },
  destination: {
    key: "destination",
    name: "Destination Wedding Management",
    text: "One team on the ground, from the first arrival to the last departure, across every venue and vendor.",
    covers: [],
  },
  hospitality: {
    key: "hospitality",
    name: "Hospitality Management",
    text: "Everything a guest touches, handled as one operation.",
    covers: ["Guest list and RSVPs", "Room blocks and allotment", "Transfers and meals"],
  },
  consultancy: {
    key: "consultancy",
    name: "Wedding Consultancy",
    text: "Independent advice for families who prefer to run their own wedding.",
    covers: ["Property and vendor shortlists", "Budget review", "A consultant on call"],
  },
  vendors: {
    key: "vendors",
    name: "Vendor Governance",
    text: "Quotes, contracts, deliverables and sign-offs held to one standard, with production run to a cue sheet.",
    covers: [
      "Like-for-like quote comparison",
      "Contracts and payment milestones",
      "Readiness checks before every function",
    ],
  },
} as const satisfies Readonly<Record<ServiceKey, Service>>;

/** An invented evening, said to be one. */
export const SAMPLE_CUES = [
  { at: "18:30", what: "Guest transfers" },
  { at: "19:00", what: "Welcome drinks" },
  { at: "19:40", what: "Couple arrive by boat" },
  { at: "20:15", what: "Family performances" },
  { at: "21:00", what: "Dinner service opens" },
] as const;

export const EXPERTISE_COPY = {
  title: "Five services, one plan.",
  lead: "Take the whole structure, or only the part you need. Each works alone and fits with the rest.",
  services: "On this page",
  discuss: "Discuss this service",
  planLabel: "Ground plan of a lakeside venue",
  cuesTitle: "From a sample cue sheet, sangeet",
  closingTitle: "Not sure which you need?",
  closingText: "Tell us about the wedding and we’ll suggest where to begin.",
} as const;
