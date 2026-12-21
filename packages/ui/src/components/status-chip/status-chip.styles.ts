import { variants, type VariantProps } from "../../lib/variants";

/**
 * StatusChip's treatments (docs/design/festival-night.md §6): solid pills that read the same on night,
 * on paper and on a colour. The word carries the meaning and an icon stands beside it, so a chip is
 * never colour alone.
 *
 *   success  deep peacock, pearl text   settled, verified, done     Holds 420, Checked 2 Nov
 *   warning  pale gold, midnight text   waiting on someone else     Asked hotel
 *   danger   gold, midnight text        needs you, late, blocked    26 h late, 2 blocked
 *   neutral  pearl shade, midnight      old, closed                 Old rate, 14 Jun
 *   info     one step in, plain text    a plain fact                Saved
 *   brand    the same, for a highlight  5-star
 *
 * The website (plain DOM) reuses the recipes, which is why the base carries `flex`:
 *
 *   <span className={chipStyles({ tone: "success" })}>
 *     <CheckIcon className={chipTextStyles({ tone: "success" })} />
 *     <span className={chipTextStyles({ tone: "success" })}>Checked 2 Nov</span>
 *   </span>
 */
export const chipStyles = variants("flex flex-row items-center gap-1.5 self-start rounded-full", {
  variants: {
    tone: {
      success: "bg-highlight-deep",
      warning: "bg-waiting",
      danger: "bg-brand",
      neutral: "bg-quiet",
      info: "bg-surface-inset",
      brand: "bg-surface-inset",
    },
    // 28 tall (32 in a card at a desk); `sm` is 24, for a dense table row.
    size: { sm: "min-h-6 px-2.5 py-0.5", md: "min-h-7 px-3 py-1" },
  },
  defaultVariants: { tone: "neutral", size: "md" },
});

export type ChipStyleProps = VariantProps<typeof chipStyles>;
export type StatusTone = NonNullable<ChipStyleProps["tone"]>;
export type ChipSize = NonNullable<ChipStyleProps["size"]>;

/** Each treatment's ink, for the label and the icon beside it. */
export const chipInk = {
  success: "text-highlight-deep-ink",
  warning: "text-waiting-ink",
  danger: "text-brand-ink",
  neutral: "text-quiet-ink",
  info: "text-primary",
  brand: "text-primary",
} as const satisfies Record<StatusTone, string>;

/** The label: Manrope 700 at 13 in the treatment's ink. */
export const chipTextStyles = variants("font-sans-bold text-xs web:font-bold lg:text-xs", {
  variants: { tone: chipInk },
  defaultVariants: { tone: "neutral" },
});
