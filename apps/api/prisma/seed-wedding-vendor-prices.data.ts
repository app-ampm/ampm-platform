/*
 * The prices of Rhea's wedding (module H, D-332), for `seed-wedding-vendor-prices.ts` to write: one its family agreed
 * to after a first that was too much, those they are deciding on, and one they wanted changed, with the next version
 * begun. Synthetic throughout (data.md).
 */
export interface SeedVersion {
  readonly title: string;
  readonly inclusions: readonly string[];
  /** In whole rupees: what the family pays. */
  readonly price: number;
  /** How many days ago the family was shown it; a draft when absent. */
  readonly shared?: number;
  /** What they answered, how many days ago, and their words. */
  readonly said?: readonly [
    decision: "accepted" | "revision_requested",
    daysAgo: number,
    comment: string | null,
  ];
  /** Whether the family was shown a newer one since. */
  readonly isReplaced?: true;
}

export interface SeedPrice {
  readonly vendor: string;
  /** The budget's own category, and the title of the line there; a new line when it has none of that title. */
  readonly category: string;
  readonly line: string;
  /** What the vendor asked, in whole rupees, with how many days ago; the last is what the proposals are built on. */
  readonly quotes: readonly (readonly [amount: number, daysAgo: number, note: string | null])[];
  readonly versions: readonly SeedVersion[];
}

export const PRICES: readonly SeedPrice[] = [
  {
    vendor: "Monsoon Frames",
    category: "photography",
    line: "Photography and film",
    quotes: [
      [560_000, 14, "With a second album, which the family doesn’t need."],
      [525_000, 11, null],
    ],
    versions: [
      {
        title: "Photography and film",
        inclusions: ["Two photographers for all three days", "A film of ten minutes", "Two albums"],
        price: 745_000,
        shared: 13,
        said: ["revision_requested", 12, "One album is enough for us."],
        isReplaced: true,
      },
      {
        title: "Photography and film",
        inclusions: ["Two photographers for all three days", "A film of ten minutes", "An album"],
        price: 690_000,
        shared: 10,
        said: ["accepted", 9, "Yes, please go ahead."],
      },
    ],
  },
  {
    vendor: "Aravalli Sound and Light",
    category: "music_and_artists",
    line: "Band and sound",
    quotes: [[470_000, 3, "They’ll hold the price if we book the crew for the haldi too."]],
    versions: [
      {
        title: "Sound and light for the sangeet",
        inclusions: ["Sound for 220 guests", "Stage light", "A crew all evening"],
        price: 590_000,
        shared: 1,
      },
    ],
  },
  {
    vendor: "Marigold Lane Décor",
    category: "decor",
    line: "Décor for the sangeet",
    quotes: [[300_000, 6, null]],
    versions: [
      {
        title: "Décor for the sangeet",
        inclusions: ["The stage", "The entrance", "Hanging marigolds over the dance floor"],
        price: 395_000,
        shared: 5,
        said: ["revision_requested", 4, "Can we have it without the entrance?"],
      },
      {
        title: "Décor for the sangeet",
        inclusions: ["The stage", "Hanging marigolds over the dance floor"],
        price: 340_000,
      },
    ],
  },
  {
    vendor: "Lakeside Films",
    category: "photography",
    line: "The wedding film",
    quotes: [[760_000, 5, null]],
    versions: [
      {
        title: "The wedding on film",
        inclusions: ["Every function", "A drone", "The film in 6 weeks"],
        price: 950_000,
        shared: 2,
      },
    ],
  },
  {
    vendor: "North Gate Pictures",
    category: "photography",
    line: "The wedding film",
    quotes: [[820_000, 5, null]],
    versions: [
      {
        title: "The wedding on film",
        inclusions: ["Every function", "A long film of each day", "The films in 10 weeks"],
        price: 1_020_000,
        shared: 2,
      },
    ],
  },
];
