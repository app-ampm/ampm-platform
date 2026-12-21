/**
 * Colour tokens: Festival Night (docs/design/festival-night.md), built on Peacock Night.
 * Semantic names only: the class is `bg-surface`, `text-primary`, `border-subtle`, `bg-brand`,
 * `bg-highlight` (.claude/rules/styling.md); the palette names never leave this package.
 *
 * The four approved colours, midnight, peacock, gold and pearl, carry the interface. Their supports
 * (night card, night edge, deep peacock, pearl shade, field) are solid, so nothing depends on blur.
 * Four function colours (`function-mehendi`…) mark a wedding function and nothing else: the
 * function's name is always printed beside them, and they never mean an error.
 *
 * Every screen sits on night. A card people read or decide on is paper: put `on-paper bg-surface` on it
 * and the same classes inside (`text-primary`, `text-muted`, `bg-highlight`…) take their paper values.
 * `surfaceScopes` holds those overrides, one scope per coloured surface; `tokens:build` writes them as
 * `.on-paper`, `.on-gold`, … and checks every text pair on each of them.
 *
 * Dark only: `light` and `dark` hold the same value on purpose, so the scheme switch has no effect.
 */

export type Hex = `#${string}`;

export interface ColorToken {
  readonly light: Hex;
  readonly dark: Hex;
}

/** The palette. Internal to the tokens: components use the semantic names below. */
export const palette = {
  midnight: "#0E1534",
  peacock: "#17968F",
  gold: "#DDB861",
  pearl: "#F1EBDD",
  nightCard: "#1A2350",
  nightEdge: "#2A3570",
  deepPeacock: "#0B5F63",
  pearlShade: "#E3DAC5",
  field: "#FFF9EA",
  mehendi: "#8DB33F",
  haldi: "#F59E1B",
  sangeet: "#C81B62",
  wedding: "#F0532D",
} as const satisfies Record<string, Hex>;

const same = (hex: Hex): ColorToken => ({ light: hex, dark: hex });

export const colors = {
  // Surfaces: the night canvas, a solid card on it, and one step further in (tracks, nested rows)
  surface: same(palette.midnight),
  "surface-elevated": same(palette.nightCard),
  "surface-inset": same(palette.nightEdge),

  // Form fields: cream on every ground, so what is typed has its own ink. Only paper needs their line;
  // `field-edge` is the line of what is empty or off (a code's next cells, a switch, a disabled button).
  field: same(palette.field),
  "field-ink": same(palette.midnight),
  "field-muted": same("#4A4E66"),
  "field-line": same(palette.field),
  "field-edge": same("#6673B8"),

  // Text: headings and values, body, labels and metadata. Disabled text is `text-primary/45`.
  primary: same(palette.pearl),
  body: same("#D8D6DC"),
  muted: same("#B9B8C4"),

  // Coloured text: `accent` for links and the emphasised word, `alert` for late, refused, wrong
  accent: same(palette.gold),
  alert: same("#FFCB5C"),

  // Lines and focus
  subtle: same(palette.nightEdge), // dividers
  strong: same(palette.pearl), // outline buttons, unticked boxes
  focus: same(palette.gold),

  // Action: gold, and the ink that sits on it
  brand: same(palette.gold),
  "brand-ink": same(palette.midnight),
  "brand-soft": same("#36373E"),

  // Highlight: peacock, where you are; deep peacock behind pearl text, what is settled
  highlight: same(palette.peacock),
  "highlight-ink": same(palette.midnight),
  "highlight-soft": same("#0F4157"),
  "highlight-deep": same(palette.deepPeacock),
  "highlight-deep-ink": same(palette.pearl),

  // Waiting on someone else: a pale gold chip with midnight text, on any surface
  waiting: same("#F6E3B4"),
  "waiting-ink": same(palette.midnight),

  // Old or closed: a pearl shade chip with midnight text, on any surface
  quiet: same(palette.pearlShade),
  "quiet-ink": same(palette.midnight),

  // A row of choices: the track, and the choice that is made
  track: same(palette.nightCard),
  "track-active": same(palette.peacock),
  "track-active-ink": same(palette.midnight),

  // Status treatments (the word in the chip carries the meaning, never the colour alone)
  success: same(palette.peacock),
  "success-soft": same("#0F4157"),
  warning: same(palette.gold),
  "warning-soft": same("#36373E"),
  danger: same(palette.gold),
  "danger-soft": same("#36373E"),
  info: same(palette.pearl),
  "info-soft": same("#1D2440"),

  // Internal figures: staff screens only, always dashed
  internal: same("#2B2A33"),
  "internal-edge": same(palette.gold),
  "internal-ink": same(palette.gold),

  // A wedding function's colour and its ink. Never an error, never without the function's name.
  "function-mehendi": same(palette.mehendi),
  "function-mehendi-ink": same(palette.midnight),
  "function-haldi": same(palette.haldi),
  "function-haldi-ink": same(palette.midnight),
  "function-sangeet": same(palette.sangeet),
  "function-sangeet-ink": same(palette.pearl),
  "function-wedding": same(palette.wedding),
  "function-wedding-ink": same(palette.midnight),

  // Scrim behind sheets and dialogs, used with an opacity step (`bg-overlay/70`)
  overlay: same(palette.midnight),
} as const satisfies Record<string, ColorToken>;

export type ColorName = keyof typeof colors;

/** Text colours that must stay readable on every neutral surface. */
export const textColors = ["primary", "body", "muted", "accent", "alert"] as const;

/** Neutral surfaces text is placed on. */
export const surfaceColors = ["surface", "surface-elevated", "surface-inset"] as const;

/** The colours that carry a status treatment (see `contrastPairs`). */
export const statusColors = ["brand", "success", "warning", "danger", "info"] as const;

/** WCAG AA for body text. */
export const MIN_TEXT_CONTRAST = 4.5;

export interface ContrastPair {
  readonly text: ColorName;
  readonly on: ColorName;
  /** Defaults to MIN_TEXT_CONTRAST; anything lower is an exception and must say why. */
  readonly min?: number;
  readonly use: string;
}

/** The overrides a coloured surface puts on the tokens inside it. */
export type SurfaceScope = Readonly<Partial<Record<ColorName, Hex>>>;

/** On a colour everything is one full-strength ink, and the main button is that ink filled in. */
function onColour(surface: Hex, ink: Hex, onInk: Hex): SurfaceScope {
  return {
    surface,
    "surface-elevated": surface,
    // A chip or a row inside a coloured card: the opposite of its ink, so the ink reads on it.
    "surface-inset": onInk,
    track: onInk,
    "track-active": ink,
    "track-active-ink": onInk,
    primary: ink,
    body: ink,
    muted: ink,
    accent: ink,
    alert: ink,
    subtle: ink,
    strong: ink,
    focus: ink,
    info: ink,
    brand: ink,
    "brand-ink": onInk,
  };
}

/**
 * One class per coloured surface: `.on-paper` and the rest. The class changes no property itself;
 * it re-points the colour variables, so pair it with `bg-surface`: `<View className="on-paper bg-surface">`.
 */
export const surfaceScopes = {
  "on-paper": {
    surface: palette.pearl,
    "surface-elevated": palette.field,
    "surface-inset": palette.pearlShade,
    "field-line": "#B9AB8B",
    "field-edge": "#B9AB8B",
    primary: palette.midnight,
    body: palette.midnight,
    muted: "#4A4E66",
    accent: palette.deepPeacock,
    alert: "#A62B18",
    subtle: palette.pearlShade,
    strong: palette.midnight,
    // Gold on pearl is 1.6:1, too faint to show where the keyboard is.
    focus: palette.midnight,
    highlight: palette.deepPeacock,
    "highlight-ink": palette.pearl,
    track: palette.pearlShade,
    "track-active": palette.midnight,
    "track-active-ink": palette.pearl,
    success: palette.deepPeacock,
    info: palette.midnight,
    internal: "#FBF1D3",
    "internal-edge": "#9A7420",
    "internal-ink": "#7A5A12",
  },
  // Undoes the others: a night card or sheet drawn inside a paper one.
  "on-night": {
    ...(Object.fromEntries(
      Object.entries(colors).map(([name, token]) => [name, token.dark]),
    ) as SurfaceScope),
    // On a night card the page's own track would vanish: one step further in.
    track: palette.nightEdge,
  },
  "on-gold": onColour(palette.gold, palette.midnight, palette.pearl),
  "on-peacock": {
    ...onColour(palette.deepPeacock, palette.pearl, palette.midnight),
    brand: palette.gold,
    "brand-ink": palette.midnight,
  },
  "on-mehendi": onColour(palette.mehendi, palette.midnight, palette.pearl),
  "on-haldi": onColour(palette.haldi, palette.midnight, palette.pearl),
  "on-sangeet": onColour(palette.sangeet, palette.pearl, palette.midnight),
  "on-wedding": onColour(palette.wedding, palette.midnight, palette.pearl),
} as const satisfies Record<string, SurfaceScope>;

export type SurfaceScopeName = keyof typeof surfaceScopes;

const neutralPairs: ContrastPair[] = textColors.flatMap((text) =>
  surfaceColors.map((on) => ({ text, on, use: `${text} text on ${on}` })),
);

/**
 * Every text-on-fill pair the system uses, checked on night and again inside each scope that changes
 * either side; `tokens:build` fails if one drops below its minimum.
 */
export const contrastPairs: readonly ContrastPair[] = [
  ...neutralPairs,
  { text: "field-ink", on: "field", use: "what was typed in a field" },
  { text: "field-muted", on: "field", use: "a field's placeholder, icon and prefix" },
  { text: "brand-ink", on: "brand", use: "the main button, needs-you chip" },
  { text: "brand", on: "surface", use: "gold text and the wordmark, on night only" },
  { text: "highlight-ink", on: "highlight", use: "active tab and segment, mark-done button" },
  { text: "highlight-ink", on: "success", use: "verified chip" },
  { text: "highlight-deep-ink", on: "highlight-deep", use: "settled chip: Holds 420, Approved" },
  { text: "waiting-ink", on: "waiting", use: "waiting chip: Asked hotel, Due 15 Dec" },
  { text: "quiet-ink", on: "quiet", use: "old or closed chip: Old rate, 14 Jun" },
  { text: "primary", on: "track", use: "a choice not made in a segmented control" },
  { text: "track-active-ink", on: "track-active", use: "the choice made in a segmented control" },
  { text: "surface", on: "primary", use: "a filter chip that is on" },
  { text: "primary", on: "highlight-soft", use: "pearl text on peacock glass" },
  { text: "body", on: "highlight-soft", use: "body text on peacock glass" },
  { text: "primary", on: "brand-soft", use: "pearl text on gold glass" },
  { text: "body", on: "brand-soft", use: "body text on gold glass" },
  { text: "info", on: "surface", use: "outline chip: Indicative, Submitted" },
  { text: "warning", on: "warning-soft", use: "waiting chip in Peacock Night's treatment" },
  { text: "brand-ink", on: "danger", use: "needs-you chip: Needs approval" },
  { text: "muted", on: "info-soft", use: "inactive chip: Stale" },
  { text: "primary", on: "internal", use: "a figure only the team sees" },
  { text: "internal-ink", on: "internal", use: "the internal panel's label" },
  { text: "function-mehendi-ink", on: "function-mehendi", use: "text on Mehendi" },
  { text: "function-haldi-ink", on: "function-haldi", use: "text on Haldi" },
  { text: "function-sangeet-ink", on: "function-sangeet", use: "text on Sangeet" },
  { text: "function-wedding-ink", on: "function-wedding", use: "text on Wedding" },
];

/** Pairs a scope never draws: `brand` is a fill there, and the glass treatments stay on night. */
export const nightOnlyPairs: readonly string[] = [
  "brand on surface",
  "warning on warning-soft",
  "primary on highlight-soft",
  "body on highlight-soft",
  "primary on brand-soft",
  "body on brand-soft",
  "muted on info-soft",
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
