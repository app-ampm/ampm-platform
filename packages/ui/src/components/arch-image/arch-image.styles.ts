/**
 * The 3px edge round an arch: gold on midnight (it turns to ink on a gold card by itself), pearl on a
 * colour. The class is read by the drawing, so it follows the card the arch stands on.
 */
export const archEdgeStyles = {
  gold: "text-brand",
  pearl: "text-highlight-deep-ink",
} as const;

export type ArchEdge = keyof typeof archEdgeStyles;

/** What the arch stands on. iOS and Android cannot cut a picture to a shape, so they paint this round it. */
export const archBehindStyles = {
  surface: "text-surface",
  elevated: "text-surface-elevated",
  inset: "text-surface-inset",
} as const;

export type ArchBehind = keyof typeof archBehindStyles;

/** The edge's width: it runs up both sides and over the point, never along the floor. */
export const ARCH_EDGE = 3;
