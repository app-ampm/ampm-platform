import { variants, type VariantProps } from "../../lib/variants";

/**
 * The count badge ("Approvals 4", docs/design/festival-night.md §5): a pill at least 20 high and wide (24 by 26 in the menu),
 * gold with midnight figures for what needs you, midnight with gold figures on the active item of the
 * menu (where gold on peacock would shout), or peacock with midnight for a highlight.
 * It grows with large type rather than clipping it. No tone names a surface: a count changes tone where it
 * stands, a name that came with one would have NativeWind make it again, and one for all of them would draw
 * gold on a gold card. The website uses the same recipes on two spans:
 *
 *   <span className={badgeStyles()}>
 *     <span className={badgeLabelStyles()}>2</span>
 *   </span>
 */
export const badgeStyles = variants(
  "flex flex-row items-center justify-center self-start rounded-full",
  {
    variants: {
      size: { sm: "min-h-5 min-w-5 px-1.5", md: "min-h-6 min-w-6.5 px-2" },
      tone: { brand: "bg-highlight", active: "bg-highlight", highlight: "bg-highlight" },
    },
    defaultVariants: { tone: "brand", size: "sm" },
  },
);

export type BadgeStyleProps = VariantProps<typeof badgeStyles>;
export type BadgeSize = NonNullable<BadgeStyleProps["size"]>;
export type BadgeTone = NonNullable<BadgeStyleProps["tone"]>;

/** The figures: Manrope 600, 12 on a tab and 14 in the menu, tabular. */
export const badgeLabelStyles = variants(
  "text-center font-sans-semibold tabular-nums web:font-semibold",
  {
    variants: {
      size: { sm: "text-2xs lg:text-2xs", md: "text-xs lg:text-xs" },
      tone: {
        brand: "text-highlight-ink",
        active: "text-highlight-ink",
        highlight: "text-highlight-ink",
      },
    },
    defaultVariants: { tone: "brand", size: "sm" },
  },
);
