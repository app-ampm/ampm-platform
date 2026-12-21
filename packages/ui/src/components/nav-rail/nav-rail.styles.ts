import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles } from "../glass-panel/glass-panel.styles";

/**
 * The admin workspace's menu (docs/design/festival-night.md §5): a night card 268 wide from the top of
 * the window to the bottom, with no gap round it. Collapsed (768 to 1199) it keeps only the icons, 80
 * wide.
 */
export const navRailStyles = variants(
  "on-night flex flex-col self-stretch bg-surface-elevated pb-5 pt-6",
  {
    variants: {
      collapsed: { true: "w-20 px-2", false: "w-rail px-3.5" },
    },
    defaultVariants: { collapsed: false },
  },
);

export type NavRailStyleProps = VariantProps<typeof navRailStyles>;

/** The wordmark, and the signed-in person at the foot. */
export const navRailHeaderStyles = variants("pb-5", {
  variants: { collapsed: { true: "items-center", false: "px-3.5" } },
  defaultVariants: { collapsed: false },
});

export const navRailFooterStyles = variants("pt-3.5", {
  variants: { collapsed: { true: "items-center", false: "px-2.5" } },
  defaultVariants: { collapsed: false },
});

/** The line between what is waiting on AMPM and the rest. */
export const navRailDividerStyles = variants("my-3 h-px bg-surface-inset", {
  variants: { collapsed: { true: "mx-3", false: "mx-3.5" } },
  defaultVariants: { collapsed: false },
});

const ROW = [
  "flex flex-row items-center rounded-full border border-transparent",
  "web:transition-colors web:duration-base web:motion-reduce:transition-none",
  focusRingStyles,
].join(" ");

/**
 * One area of the menu: a pill row 46 tall with an icon and a label; the open one is peacock with
 * midnight text. Collapsed, it is a 44 circle around the icon. The website can reuse the recipe on a
 * link, so it also sets `flex`.
 */
export const navRailItemStyles = variants(ROW, {
  variants: {
    active: {
      true: "bg-highlight",
      false: "active:bg-surface-inset web:hover:bg-surface-inset",
    },
    collapsed: {
      true: "h-touch w-touch justify-center self-center",
      false: "min-h-11.5 gap-3 px-3.5 py-1",
    },
  },
  defaultVariants: { active: false, collapsed: false },
});

export type NavRailItemStyleProps = VariantProps<typeof navRailItemStyles>;

/** A page inside the open area: 38 tall, its words under the area's words. */
export const navRailPageStyles = `${ROW} min-h-9.5 pl-11.5 pr-3.5 active:bg-surface-inset web:hover:bg-surface-inset`;

/** The collapse toggle: a quiet 44 circle with a chevron. */
export const navRailToggleStyles = variants(
  [
    "mb-2 mt-2 flex h-touch w-touch items-center justify-center rounded-full border border-transparent",
    "active:bg-surface-inset web:transition-colors web:duration-base web:hover:bg-surface-inset",
    focusRingStyles,
  ],
  {
    variants: { collapsed: { true: "self-center", false: "self-start" } },
    defaultVariants: { collapsed: false },
  },
);

/** A count on a collapsed item rides the icon's top-right corner. */
export const navRailCollapsedBadgeStyles = "absolute -right-3 -top-2.5";
