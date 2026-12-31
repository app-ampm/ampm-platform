/**
 * Colour tokens: Dusk (docs/design/dusk.md).
 * Semantic names only: the class is `bg-surface`, `text-primary`, `border-subtle`, `bg-brand`,
 * `bg-highlight` (.claude/rules/styling.md); the palette names never leave this package.
 *
 * Obsidian, warm ivory, champagne gold and graphite carry the interface; soft grey, deep bronze and ivory mist
 * support them. Everything stands on obsidian, the team's pages too. An ivory card is the one thing to act on, and
 * its button is dark; gold is the one main action of a screen. A wedding function has no colour of its own: its name
 * tells which it is, so the four `function-*` tokens hold the same quiet value.
 *
 * `surfaceScopes` holds what a card changes for the parts inside it, one scope per coloured surface: put
 * `on-paper bg-surface` on it and the same classes inside (`text-primary`, `text-muted`, `bg-brand`…) take their
 * ivory values. `tokens:build` writes them as `.on-paper`, `.on-gold`, … and checks every text pair on each of them.
 *
 * The device's own light and dark change nothing: what a page stands on is a scope, not a scheme.
 */

export type Hex = `#${string}`;

export interface ColorToken {
  readonly light: Hex;
  readonly dark: Hex;
}

/** The palette. Internal to the tokens: components use the semantic names below. */
export const palette = {
  // The seven brand colours
  obsidian: "#151515",
  ivory: "#F5F0E7",
  gold: "#B79A68",
  graphite: "#333333",
  softGrey: "#AAA69F",
  bronze: "#806B4D",
  ivoryMist: "#E8E1D5",
  // Steps of those: panels on obsidian, small gold text, lines, and the ivory card's own quiet tones
  panel: "#1E1D1C",
  panelIn: "#2C2A27",
  umber: "#4A443A",
  sand: "#D8D2C7",
  paleGold: "#CDB283",
  line: "#7A7367",
  darkBronze: "#6E5B40",
  // The part of a bar that isn't filled, on gold: its obsidian at 22%
  goldShade: "#937D56",
  ivoryShade: "#EFE8DC",
  ivoryRule: "#D3C8B4",
  ivoryLine: "#8F8370",
  ivoryMuted: "#5C564D",
} as const satisfies Record<string, Hex>;

const same = (hex: Hex): ColorToken => ({ light: hex, dark: hex });

export const colors = {
  // Surfaces: the obsidian canvas, a solid panel on it, and one step further in (a chosen menu row, an empty picture)
  surface: same(palette.obsidian),
  "surface-elevated": same(palette.panel),
  "surface-inset": same(palette.panelIn),

  // Form fields: obsidian with a line round them, so a field on a panel is a step down, not a light box.
  // `field-edge` is the line of what is empty or off (a code's next cells, a disabled button).
  field: same(palette.obsidian),
  "field-ink": same(palette.ivory),
  "field-muted": same(palette.softGrey),
  "field-line": same(palette.line),
  "field-edge": same(palette.line),

  // Text: headings and values, body, labels and metadata. Disabled text is `text-primary/70`.
  primary: same(palette.ivory),
  body: same(palette.sand),
  muted: same(palette.softGrey),

  // Coloured text: `accent` for small gold text and links, `alert` for late, refused, wrong. There is no red: an
  // alert is gold with the problem icon and words that say what to do.
  accent: same(palette.paleGold),
  alert: same(palette.paleGold),

  // Lines and focus
  subtle: same(palette.graphite), // dividers
  strong: same(palette.line), // outline buttons, unticked boxes, chips
  focus: same(palette.paleGold),

  // Action: gold, and the ink that sits on it. One on each screen.
  brand: same(palette.gold),
  "brand-ink": same(palette.obsidian),
  "brand-hover": same(palette.paleGold), // under the pointer

  // Highlight: where you are and what is chosen, brown with a gold edge; the deep one is a quiet solid button
  highlight: same(palette.umber),
  "highlight-ink": same(palette.ivory),
  "highlight-deep": same(palette.graphite),
  "highlight-deep-ink": same(palette.ivory),

  // Waiting on someone else
  waiting: same(palette.umber),
  "waiting-ink": same(palette.ivory),

  // Old or closed
  quiet: same(palette.panelIn),
  "quiet-ink": same(palette.softGrey),

  // A row of choices: the track, and the choice that is made
  track: same(palette.panel),
  "track-active": same(palette.umber),
  "track-active-ink": same(palette.ivory),

  // Internal figures: staff screens only, always dashed, always with a lock
  internal: same(palette.panel),
  "internal-edge": same(palette.paleGold),
  "internal-ink": same(palette.paleGold),

  // A wedding function has no colour of its own: its name is always printed.
  "function-mehendi": same(palette.umber),
  "function-mehendi-ink": same(palette.ivory),
  "function-haldi": same(palette.umber),
  "function-haldi-ink": same(palette.ivory),
  "function-sangeet": same(palette.umber),
  "function-sangeet-ink": same(palette.ivory),
  "function-wedding": same(palette.umber),
  "function-wedding-ink": same(palette.ivory),

  // The legal mark beside a dish: a shape in a square on ivory, on any card. Never an error, never a status.
  "food-ground": same(palette.ivory),
  "food-veg": same("#3E6B2B"),
  "food-non-veg": same("#A62B18"),

  // Scrim behind sheets and dialogs, used with an opacity step (`bg-overlay/70`)
  overlay: same(palette.obsidian),
} as const satisfies Record<string, ColorToken>;

export type ColorName = keyof typeof colors;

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
    brand: ink,
    "brand-ink": onInk,
    "brand-hover": palette.graphite,
  };
}

/** Every token at its own value: undoes whatever scope is around it. */
const ON_NIGHT: Readonly<Record<ColorName, Hex>> = {
  ...(Object.fromEntries(
    Object.entries(colors).map(([name, token]) => [name, token.dark]),
  ) as Record<ColorName, Hex>),
  // On a panel the page's own track would vanish: one step further in.
  track: palette.panelIn,
};

/** The four functions look alike: a panel one step in, with their name on it. */
const ON_FUNCTION: SurfaceScope = {
  ...onColour(palette.panelIn, palette.ivory, palette.obsidian),
  brand: palette.gold,
  "brand-ink": palette.obsidian,
  "brand-hover": palette.paleGold,
};

/**
 * One class per coloured surface: `.on-paper` and the rest. The class changes no property itself;
 * it re-points the colour variables, so pair it with `bg-surface`: `<View className="on-paper bg-surface">`.
 */
export const surfaceScopes = {
  // The ivory card: the one thing to act on. Its main button is obsidian, not gold.
  "on-paper": {
    brand: palette.obsidian,
    "brand-ink": palette.ivory,
    "brand-hover": palette.graphite,
    surface: palette.ivory,
    "surface-elevated": palette.ivoryShade,
    "surface-inset": palette.ivoryMist,
    field: palette.ivory,
    "field-ink": palette.obsidian,
    "field-muted": palette.ivoryMuted,
    "field-line": palette.ivoryLine,
    "field-edge": palette.ivoryLine,
    primary: palette.obsidian,
    body: palette.graphite,
    muted: palette.ivoryMuted,
    accent: palette.darkBronze,
    alert: palette.obsidian,
    subtle: palette.ivoryRule,
    strong: palette.bronze,
    // Gold on ivory is 2.4:1, too faint to show where the keyboard is.
    focus: palette.obsidian,
    highlight: palette.obsidian,
    "highlight-ink": palette.ivory,
    "highlight-deep": palette.obsidian,
    "highlight-deep-ink": palette.ivory,
    waiting: palette.ivoryRule,
    "waiting-ink": palette.obsidian,
    quiet: palette.ivoryMist,
    "quiet-ink": palette.ivoryMuted,
    track: palette.ivoryMist,
    "track-active": palette.obsidian,
    "track-active-ink": palette.ivory,
    internal: palette.ivoryMist,
    "internal-edge": palette.bronze,
    "internal-ink": palette.darkBronze,
  },
  // The team's pages stand on obsidian like everybody's. The name stays until the last step takes it out.
  "on-day": ON_NIGHT,
  // Undoes the others: a panel or a sheet drawn inside an ivory card.
  "on-night": ON_NIGHT,
  // The main number of a screen: one at most.
  "on-gold": {
    ...onColour(palette.gold, palette.obsidian, palette.ivory),
    waiting: palette.goldShade,
    "waiting-ink": palette.obsidian,
  },
  // What is settled: a graphite panel.
  "on-peacock": {
    ...onColour(palette.graphite, palette.ivory, palette.obsidian),
    brand: palette.gold,
    "brand-ink": palette.obsidian,
    "brand-hover": palette.paleGold,
  },
  "on-mehendi": ON_FUNCTION,
  "on-haldi": ON_FUNCTION,
  "on-sangeet": ON_FUNCTION,
  "on-wedding": ON_FUNCTION,
} as const satisfies Record<string, SurfaceScope>;

export type SurfaceScopeName = keyof typeof surfaceScopes;

/**
 * `scope-ready`: for a part that takes a scope in some states and none in others, such as a button whose
 * variant changes. NativeWind makes a view again when its first CSS variable arrives after it was drawn,
 * so this gives it one from the start. No colour reads the variable: the part keeps the colours of the
 * card it stands on, whichever that is. The class reads it itself, since NativeWind leaves out a variable
 * that nothing in the stylesheet reads.
 *
 *   <Pressable className={cn("scope-ready", isOn && "on-paper bg-surface")}>…</Pressable>
 */
export const scopeReady = {
  "scope-ready": { "--scope-ready": "1", "--scope-ready-read": "var(--scope-ready)" },
} as const;
