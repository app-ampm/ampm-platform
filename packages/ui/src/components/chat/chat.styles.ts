import { variants, type VariantProps } from "../../lib/variants";

/**
 * Live chat's pieces. A bubble is the reader's own (deep peacock, at the right) or the other side's (a
 * night card, at the left), 22 round with the corner nearest its sender tightened, within four fifths of
 * the width. The composer is the field in a night pill with the gold round Send beside it.
 */
export const bubbleRowStyles = variants("max-w-sm gap-1 lg:max-w-md", {
  variants: { mine: { true: "ml-10 items-end self-end", false: "mr-10 items-start self-start" } },
  defaultVariants: { mine: false },
});

export const bubbleStyles = variants("rounded-lg px-4 py-3", {
  variants: {
    mine: {
      true: "on-peacock rounded-br-sm bg-surface",
      false: "on-night rounded-tl-sm bg-surface-elevated",
    },
  },
  defaultVariants: { mine: false },
});

export const typingStyles =
  "flex-row items-center gap-1.5 self-start rounded-full bg-surface-elevated px-3.5 py-2.5";

/** The three dots, fading left to right. */
export const typingDotStyles = variants("h-1.5 w-1.5 rounded-full", {
  variants: { step: { 0: "bg-primary/70", 1: "bg-primary/45", 2: "bg-primary/25" } },
  defaultVariants: { step: 0 },
});

export const composerStyles = "flex-row items-end gap-2.5";

/** The field: a night pill that grows to a few lines, its placeholder and cursor coloured by class. */
export const composerFieldStyles = [
  "max-h-32 min-h-13 flex-1 rounded-bar bg-track px-4.5 py-3.5 font-sans text-base text-primary",
  "caret-accent placeholder:text-muted native:selection:text-accent",
  "web:focus-visible:shadow-halo web:outline-none",
].join(" ");

export type BubbleStyleProps = VariantProps<typeof bubbleStyles>;
