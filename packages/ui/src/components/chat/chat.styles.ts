import { variants, type VariantProps } from "../../lib/variants";

/**
 * Live chat's pieces (AMessages). A bubble is the reader's own (the chosen brown, set in from the left) or the other
 * side's (a panel, set in from the right); both are as wide as the column leaves them, with who and when inside. The
 * composer is a field with Send beside it.
 */
export const bubbleRowStyles = variants("flex flex-row items-start gap-2.5", {
  variants: { mine: { true: "ml-6 md:ml-16", false: "mr-6 md:mr-16" } },
  defaultVariants: { mine: false },
});

export const bubbleStyles = variants("flex min-w-0 flex-1 flex-col gap-1.5 rounded px-4.5 py-3.5", {
  variants: {
    mine: {
      true: "bg-waiting",
      // The track is one step in from whatever it stands on: the page, or a panel.
      false: "bg-track",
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
 * `bar`: the field and Send side by side at a screen's foot · `pill`: a field with a named Send beside it, for comments (AProposal) ·
 * `paper`: the bar on a paper footer, its field cream · `desk`: a paper card of its own, the words over
 * a row of tools and a named Send, for the team's inbox.
 */
export const composerStyles = variants("", {
  variants: {
    look: {
      bar: "flex-row items-end gap-2.5",
      pill: "flex-row items-end gap-2.5",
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
        pill: "flex-1 rounded border border-field-line bg-field px-4 py-3.5",
        paper: "flex-1 rounded-bar border-1.5 border-field-line bg-field px-4.5 py-3.5",
        desk: "w-full rounded bg-transparent px-1.5 py-2.5",
      },
    },
    defaultVariants: { look: "bar" },
  },
);

export type ComposerLook = NonNullable<VariantProps<typeof composerStyles>["look"]>;

export type BubbleStyleProps = VariantProps<typeof bubbleStyles>;
