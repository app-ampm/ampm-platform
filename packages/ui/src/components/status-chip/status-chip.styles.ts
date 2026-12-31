import { variants, type VariantProps } from "../../lib/variants";

/**
 * StatusChip's treatments (docs/design/dusk.md §5): small, nearly square labels that read the same on obsidian and
 * on ivory. The word carries the meaning and an icon stands beside it, so a label is never colour alone.
 *
 *   danger   gold, obsidian text      someone must act now          Needs approval, 2 blocked
 *   warning  brown, ivory text        waiting on someone else       Waiting on hotel
 *   success  a line, a gold tick      finished or confirmed         Verified 28 Nov
 *   neutral  a quiet fill, grey text  old, closed                   Old rate, 14 Jun
 *   info     a faint line             a plain fact                  Indicative
 *   brand    the same                 5-star
 *
 * The website (plain DOM) reuses the recipes, which is why the base carries `flex`:
 *
 *   <span className={chipStyles({ tone: "success" })}>
 *     <CheckIcon className={chipTextStyles({ tone: "success" })} />
 *     <span className={chipTextStyles({ tone: "success" })}>Checked 2 Nov</span>
 *   </span>
 */
export const chipStyles = variants(
  "flex flex-row items-center gap-1.5 self-start rounded-xs border border-transparent",
  {
    variants: {
      tone: {
        success: "border-strong bg-surface-elevated",
        warning: "bg-waiting",
        danger: "bg-brand",
        neutral: "bg-quiet",
        info: "border-subtle bg-surface-elevated",
        brand: "border-subtle bg-surface-elevated",
      },
      // 28 tall (32 in a card at a desk); `sm` is 24, for a dense table row.
      size: { sm: "min-h-6 px-2.5 py-0.5", md: "min-h-7 px-2.5 py-1" },
    },
    defaultVariants: { tone: "neutral", size: "md" },
  },
);

export type ChipStyleProps = VariantProps<typeof chipStyles>;
export type StatusTone = NonNullable<ChipStyleProps["tone"]>;
export type ChipSize = NonNullable<ChipStyleProps["size"]>;

/** Each treatment's ink, for the label and the icon beside it. */
export const chipInk = {
  success: "text-primary",
  warning: "text-waiting-ink",
  danger: "text-brand-ink",
  neutral: "text-quiet-ink",
  info: "text-muted",
  brand: "text-muted",
} as const satisfies Record<StatusTone, string>;

/** The icon beside the label: a tick is gold, any other is the label's ink. */
export const chipIconInk = { ...chipInk, success: "text-accent" } as const satisfies Record<
  StatusTone,
  string
>;

/** The label: Manrope 600 at 13 in the treatment's ink. */
export const chipTextStyles = variants("font-sans-semibold text-xs web:font-semibold lg:text-xs", {
  variants: { tone: chipInk },
  defaultVariants: { tone: "neutral" },
});
