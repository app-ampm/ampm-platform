import { variants, type VariantProps } from "../../lib/variants";

/**
 * Live chat's pieces (CP-42, P9 and C8; TW-98 reuses them). A bubble is the reader's own (peacock 10%
 * on a pearl 26% stroke, at the right) or the other side's (midnight glass on a pearl 16% stroke, at
 * the left); both 22 round, within four fifths of the width. The meta line under it ("11:42 · READ", "RITU · 11:47") is tabular 10 in
 * pearl 55%. The composer is a glass pill holding the field and the gold Send.
 */
export const bubbleRowStyles = variants("w-4/5 gap-1", {
  variants: { mine: { true: "items-end self-end", false: "items-start self-start" } },
  defaultVariants: { mine: false },
});

export const bubbleStyles = variants("rounded-lg border px-4 py-3", {
  variants: {
    mine: { true: "border-primary/26 bg-highlight/10", false: "border-primary/16 bg-surface/40" },
  },
  defaultVariants: { mine: false },
});

export const bubbleMetaStyles = "font-sans text-2xs uppercase tabular-nums text-primary/55";

export const typingStyles =
  "flex-row items-center gap-1.5 self-start rounded-full bg-surface/40 px-3.5 py-2.5";

/** The three dots, fading left to right as the mock draws them. */
export const typingDotStyles = variants("h-1.5 w-1.5 rounded-full", {
  variants: { step: { 0: "bg-primary/70", 1: "bg-primary/45", 2: "bg-primary/25" } },
  defaultVariants: { step: 0 },
});

export const composerStyles =
  "flex-row items-end gap-2 rounded-full border border-primary/20 bg-surface/50 py-2 pl-4 pr-2 web:backdrop-blur-glass web:backdrop-saturate-glass";

export const composerFieldStyles =
  "max-h-32 min-h-touch flex-1 bg-transparent py-3 font-sans text-base text-primary web:outline-none web:placeholder:text-muted";

export type BubbleStyleProps = VariantProps<typeof bubbleStyles>;
