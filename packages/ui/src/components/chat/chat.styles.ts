import { variants, type VariantProps } from "../../lib/variants";

/**
 * Live chat's pieces. A bubble is the reader's own (deep peacock, at the right) or the other side's (a
 * night card, at the left), 22 round with the corner nearest its sender tightened, within four fifths of
 * the width. The composer is the field in a night pill with the gold round Send beside it.
 */
export const bubbleRowStyles = variants("flex flex-row items-start gap-2.5", {
  variants: { mine: { true: "ml-10 self-end", false: "mr-6 self-start" } },
  defaultVariants: { mine: false },
});

/** The bubble over its meta line, both on the sender's side. */
export const bubbleColumnStyles = variants(
  "flex max-w-sm shrink flex-col gap-1 md:max-w-md xl:max-w-xl",
  {
    variants: { mine: { true: "items-end", false: "items-start" } },
    defaultVariants: { mine: false },
  },
);

export const bubbleStyles = variants("rounded-lg px-4 py-3 md:rounded-xl md:px-5 md:py-3.5", {
  variants: {
    mine: {
      true: "on-peacock rounded-br-sm bg-surface",
      // The track is one step in from whatever it stands on: the page, or a night card.
      false: "rounded-tl-sm bg-track",
    },
  },
  defaultVariants: { mine: false },
});

export const typingStyles =
  "flex-row items-center gap-1.5 self-start rounded-full bg-track px-3.5 py-2.5";

/** The three dots, fading left to right. */
export const typingDotStyles = variants("h-1.5 w-1.5 rounded-full", {
  variants: { step: { 0: "bg-primary/70", 1: "bg-primary/45", 2: "bg-primary/25" } },
  defaultVariants: { step: 0 },
});

/**
 * `bar`: the field and Send side by side at a screen's foot · `pill`: both inside one pill, on a card ·
 * `paper`: the bar on a paper footer, its field cream · `desk`: a paper card of its own, the words over
 * a row of tools and a named Send, for the team's inbox.
 */
export const composerStyles = variants("", {
  variants: {
    look: {
      bar: "flex-row items-end gap-2.5",
      pill: "flex-row items-end gap-2 rounded-3xl bg-track p-2",
      paper: "flex-row items-end gap-2.5",
      desk: "gap-2.5 rounded-xl bg-surface-elevated px-4 py-3.5",
    },
  },
  defaultVariants: { look: "bar" },
});

/** The field: a night pill that grows to a few lines, its placeholder and cursor coloured by class. */
export const composerFieldStyles = variants(
  [
    "max-h-32 min-h-13 font-sans text-base text-primary",
    "native:selection:text-accent caret-accent placeholder:text-muted",
    "web:outline-none web:focus-visible:shadow-halo",
  ],
  {
    variants: {
      look: {
        bar: "flex-1 rounded-bar border border-field-line bg-field px-4.5 py-3.5",
        pill: "flex-1 rounded-bar bg-transparent px-4.5 py-3.5",
        paper: "flex-1 rounded-bar border-1.5 border-field-line bg-field px-4.5 py-3.5",
        desk: "w-full rounded bg-transparent px-1.5 py-2.5",
      },
    },
    defaultVariants: { look: "bar" },
  },
);

export type ComposerLook = NonNullable<VariantProps<typeof composerStyles>["look"]>;

export type BubbleStyleProps = VariantProps<typeof bubbleStyles>;
