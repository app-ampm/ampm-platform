import type { ColorName, SurfaceScopeName } from "./colors";

/*
 * What has to be readable, and visible, on what: `tokens:build` measures all of it and stops where one falls short
 * (scripts/check-contrast.ts). Apart from the colours, which every visitor of the portal downloads.
 */

/** Text colours that must stay readable on every neutral surface. */
export const textColors = ["primary", "body", "muted", "accent", "alert"] as const;

/** Neutral surfaces text is placed on. */
export const surfaceColors = ["surface", "surface-elevated", "surface-inset"] as const;

/** WCAG AA for body text. */
export const MIN_TEXT_CONTRAST = 4.5;

export interface ContrastPair {
  readonly text: ColorName;
  readonly on: ColorName;
  /** Defaults to MIN_TEXT_CONTRAST; anything lower is an exception and must say why. */
  readonly min?: number;
  readonly use: string;
  /** Drawn on the obsidian ground only: inside a coloured card this colour is a fill. */
  readonly nightOnly?: true;
}

const neutralPairs: ContrastPair[] = textColors.flatMap((text) =>
  surfaceColors.map((on) => ({ text, on, use: `${text} text on ${on}` })),
);

/**
 * Every text-on-fill pair the system uses, checked on obsidian and again inside each scope that changes
 * either side; `tokens:build` fails if one drops below its minimum.
 */
export const contrastPairs: readonly ContrastPair[] = [
  ...neutralPairs,
  { text: "field-ink", on: "field", use: "what was typed in a field" },
  { text: "field-muted", on: "field", use: "a field's placeholder, icon and prefix" },
  { text: "brand-ink", on: "brand", use: "the main button, needs-you chip" },
  { text: "brand-ink", on: "brand-hover", use: "the main button under the pointer" },
  { text: "brand", on: "surface", use: "gold text and the wordmark", nightOnly: true },
  { text: "highlight-ink", on: "highlight", use: "a chosen chip, menu row or segment" },
  {
    text: "highlight-deep-ink",
    on: "highlight-deep",
    use: "a quiet solid button, the dark button of an ivory card",
  },
  { text: "waiting-ink", on: "waiting", use: "waiting chip: Asked hotel, Due 15 Dec" },
  { text: "quiet-ink", on: "quiet", use: "old or closed chip: Old rate, 14 Jun" },
  { text: "primary", on: "track", use: "a choice not made in a segmented control" },
  { text: "track-active-ink", on: "track-active", use: "the choice made in a segmented control" },
  { text: "surface", on: "primary", use: "a filter chip that is on" },
  { text: "primary", on: "internal", use: "a figure only the team sees" },
  { text: "internal-ink", on: "internal", use: "the internal panel's label" },
  { text: "function-mehendi-ink", on: "function-mehendi", use: "text on Mehendi" },
  { text: "function-haldi-ink", on: "function-haldi", use: "text on Haldi" },
  { text: "function-sangeet-ink", on: "function-sangeet", use: "text on Sangeet" },
  { text: "function-wedding-ink", on: "function-wedding", use: "text on Wedding" },
];

/** The scopes a whole page can stand on; every other one is a card on either of them. */
export const groundScopes = ["on-night", "on-day"] as const satisfies readonly SurfaceScopeName[];

export type GroundScopeName = (typeof groundScopes)[number];

/** A card's own neutrals, each with all the text strengths: the grounds, and ivory. */
export const neutralScopes: readonly SurfaceScopeName[] = [...groundScopes, "on-paper"];

/** WCAG 1.4.11: what has to be seen without being read, such as the ring round what the keyboard is on. */
export const MIN_SHAPE_CONTRAST = 3;

export interface ShapePair {
  readonly shape: ColorName;
  readonly on: ColorName;
  readonly use: string;
}

/** The shapes that must be told from what they are drawn on, in every neutral scope. */
export const shapePairs: readonly ShapePair[] = [
  ...surfaceColors.flatMap((on): ShapePair[] => [
    { shape: "focus", on, use: "the ring round what the keyboard is on" },
    { shape: "strong", on, use: "the line of a button or an unticked box" },
  ]),
  { shape: "food-veg", on: "food-ground", use: "the mark beside a vegetarian dish" },
  { shape: "food-non-veg", on: "food-ground", use: "the mark beside a dish that is not" },
];

/** On a coloured card the card itself, its rows, buttons and chips are drawn, never a field. */
export const colourScopeSurfaces: readonly ColorName[] = [
  "surface",
  "surface-inset",
  "track",
  "track-active",
  "brand",
  "highlight-deep",
  "waiting",
  "quiet",
];
