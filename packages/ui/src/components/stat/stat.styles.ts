import { variants, type VariantProps } from "../../lib/variants";

/** A stat's column: the label, the big number, the caption, left or centred. */
export const statStyles = variants("flex flex-col gap-1", {
  variants: {
    align: { left: "items-start", center: "items-center" },
  },
  defaultVariants: { align: "left" },
});

export type StatStyleProps = VariantProps<typeof statStyles>;
export type StatAlign = NonNullable<StatStyleProps["align"]>;

/** md 44 for a count on a card, lg 64 (88 at a desk) for a countdown. */
export type StatSize = "md" | "lg";
export const statValueSize: Record<StatSize, string> = {
  md: "text-5xl lg:text-5xl",
  lg: "text-6xl lg:text-7xl",
};

/**
 * The number's colour: plain for counts, the accent for countdowns, peacock for done and ready totals
 * (display size only: peacock is never small text).
 */
export type StatTone = "primary" | "accent" | "highlight";

/** The label and caption: muted (default), or plain body text. A coloured card's scope inks both. */
export type StatDetailTone = "muted" | "body";
