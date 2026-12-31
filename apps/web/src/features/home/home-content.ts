import type { CardTone, PhotoName } from "@ampm/ui/styles";

/*
 * The home page's lists (PUB-01, the boards Web-Home and WebM-Home). The board also draws weddings AMPM
 * has run and a family's words: both are samples, so neither is here until AMPM supplies its own, with
 * the families' permission. Nor is there a count of hotels, here or on How it works: it would have to
 * match what the catalogue really holds.
 */

export interface Stage {
  readonly title: string;
  readonly summary: string;
  /** The phone card's shorter line. */
  readonly summaryShort: string;
  /** How the stage is paid for, at the foot of its card. */
  readonly terms: string;
  readonly tone: CardTone;
  readonly photo: PhotoName;
}

export const STAGES: readonly Stage[] = [
  {
    title: "Discover hotels",
    summary:
      "Hotels across India with venues, rooms, menus and indicative rates, each marked with the date AMPM last checked it.",
    summaryShort: "Hotels across India, each rate dated.",
    terms: "Subscription, one month",
    tone: "peacock",
    photo: "lake",
  },
  {
    title: "Hotel assistance",
    summary:
      "We check availability with the property, negotiate, arrange site visits and bring you proposals to approve.",
    summaryShort: "Availability, negotiation and site visits.",
    terms: "Included, or by agreement",
    tone: "night",
    photo: "book",
  },
  {
    title: "Complete management",
    summary:
      "Functions, vendors, designs, guests, rooms, transport and the wedding day itself, run by one team.",
    summaryShort: "Functions, vendors, guests and the day.",
    terms: "Fee agreed with AMPM",
    // The wedding's own colour: this stage is the wedding.
    tone: "wedding",
    photo: "mandap",
  },
];

export interface FunctionPanel {
  readonly key: "mehendi" | "haldi" | "sangeet" | "wedding";
  readonly name: string;
  readonly line: string;
  readonly photo: PhotoName;
}

/** The four functions, each with its photograph. */
export const FUNCTION_PANELS: readonly FunctionPanel[] = [
  {
    key: "mehendi",
    name: "Mehendi",
    line: "Afternoon in the shade, swings, green and yellow.",
    photo: "arches",
  },
  { key: "haldi", name: "Haldi", line: "Morning sun, brass, petals on everyone.", photo: "tree2" },
  {
    key: "sangeet",
    name: "Sangeet",
    line: "Both families on stage, lights over the water.",
    photo: "mandap2",
  },
  {
    key: "wedding",
    name: "Wedding",
    line: "The mandap at dusk, and the pheras.",
    photo: "pavilion",
  },
];

/** How many of the public destinations (name order, D-241) the home page shows. */
export const HOME_DESTINATION_COUNT = 6;
