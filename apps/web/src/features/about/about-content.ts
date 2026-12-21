import type { ArtName, CardTone, OutlineName } from "@ampm/ui/styles";

/*
 * The about page's words (PUB-05, the boards Web-About and WebM-About). The team shows roles only: no
 * names are given, and a drawing stands in each arch until AMPM supplies the portraits.
 */

export const ABOUT_COPY = {
  title: "One team, from the first call to the last departure",
  story: [
    "AMPM plans destination weddings in India. We started with hotels: knowing which ones work for a wedding, what they really cost, and who to call.",
    "That knowledge is now a database you can search yourself. When you want more, the same team runs the rest, function by function.",
  ],
  teamTitle: "The people you’ll work with",
} as const;

export interface Principle {
  readonly title: string;
  readonly body: string;
  readonly icon: OutlineName;
  /** Deep peacock for what is settled, gold for what waits for the family's yes, night for the work. */
  readonly tone: CardTone;
}

export const PRINCIPLES: readonly Principle[] = [
  {
    title: "Dated, not guessed",
    body: "Every hotel rate carries the date AMPM last checked it. When a rate is old, we say so.",
    icon: "calendar-check",
    tone: "peacock",
  },
  {
    title: "Nothing without your yes",
    body: "Designs, menus, proposals and invitations come to you as versions. You approve the exact version, and it doesn’t change after.",
    icon: "stamp",
    tone: "gold",
  },
  {
    title: "Ready before it’s live",
    body: "No function starts until its checklist is complete, or an authorised manager has signed off an exception.",
    icon: "list-checks",
    tone: "night",
  },
];

export interface TeamRole {
  readonly role: string;
  readonly focus: string;
  /** What the team looks after, drawn, until there is a portrait. */
  readonly art: ArtName;
}

export const TEAM: readonly TeamRole[] = [
  { role: "Founder", focus: "Keeps the hotel database", art: "haveli" },
  { role: "Hotel team", focus: "Availability, visits, proposals", art: "lake" },
  { role: "Production", focus: "Décor, cues and the day", art: "sangeet" },
  { role: "Guests and hospitality", focus: "Replies, rooms, transfers", art: "invite" },
];
