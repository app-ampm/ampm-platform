import { variants, type VariantProps } from "../../lib/variants";

/**
 * The count badge ("Approvals 4", docs/design/festival-night.md §5): a pill at least 20 high and wide,
 * gold with midnight figures for what needs you, midnight with gold figures on the active item of the
 * menu (where gold on peacock would shout), or peacock with midnight for a highlight.
 * It grows with large type rather than clipping it. The website uses the same recipes on two spans:
 *
 *   <span className={badgeStyles()}>
 *     <span className={badgeLabelStyles()}>2</span>
 *   </span>
 */
export const badgeStyles = variants(
  "flex min-h-5 min-w-5 flex-row items-center justify-center self-start rounded-full px-1.5",
  {
    variants: {
      tone: { brand: "bg-brand", active: "on-night bg-surface", highlight: "bg-highlight" },
    },
    defaultVariants: { tone: "brand" },
  },
);

export type BadgeStyleProps = VariantProps<typeof badgeStyles>;
export type BadgeTone = NonNullable<BadgeStyleProps["tone"]>;

/** The figures: Manrope 800 at 12, tabular. */
export const badgeLabelStyles = variants(
  "text-center font-sans-extrabold text-2xs tabular-nums web:font-extrabold lg:text-2xs",
  {
    variants: {
      tone: { brand: "text-brand-ink", active: "text-accent", highlight: "text-highlight-ink" },
    },
    defaultVariants: { tone: "brand" },
  },
);
