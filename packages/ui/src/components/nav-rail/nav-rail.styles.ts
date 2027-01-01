import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles } from "../../lib/surface-styles";

/** `card` has a rule at its edge; `surface` has none, for the places, which stand beside a list with its own. */
const RAIL_TONE = { card: "border-r border-subtle bg-surface", surface: "bg-surface" } as const;

/**
 * The admin workspace's menu (docs/design/dusk.md §4): 268 wide, from the top of
 * the window to the bottom, with no gap round it. Collapsed (768 to 1199) it is 80 wide: each icon
 * with its short name under it.
 */
export const navRailStyles = variants("on-night flex flex-col self-stretch pb-5 pt-6", {
  variants: {
    collapsed: { true: "w-20 px-2", false: "w-rail px-3.5" },
    tone: RAIL_TONE,
  },
  defaultVariants: { collapsed: false, tone: "card" },
});

export type NavRailStyleProps = VariantProps<typeof navRailStyles>;
export type NavRailTone = NonNullable<NavRailStyleProps["tone"]>;

/** The wordmark with the button that opens or closes the whole menu: under it folded, beside it open. */
export const navRailHeaderStyles = variants("min-h-touch pb-3", {
  variants: {
    collapsed: {
      true: "items-center gap-1",
      false: "flex-row items-center justify-between pl-3.5",
    },
  },
  defaultVariants: { collapsed: false },
});

/** The signed-in person at the foot. */
export const navRailFooterStyles = variants("pt-3.5", {
  variants: { collapsed: { true: "items-center", false: "px-2.5" } },
  defaultVariants: { collapsed: false },
});

/** The line between what is waiting on AMPM and the rest. */
export const navRailDividerStyles = variants("my-3 h-px bg-surface-inset", {
  variants: { collapsed: { true: "mx-3", false: "mx-3.5" } },
  defaultVariants: { collapsed: false },
});

const PRESSED = "web:transition-colors web:duration-base web:motion-reduce:transition-none";
const ROW = [
  "flex flex-row items-center rounded border border-transparent",
  PRESSED,
  focusRingStyles,
].join(" ");

/**
 * One area of the menu: a pill row 46 tall with an icon and a label; the open one is brown with
 * ivory text. Collapsed, it is 56 tall with its name under the icon, whose pill carries the fill
 * (`navRailCollapsedPillStyles`). The website can reuse the recipe on a link, so it also sets `flex`.
 */
export const navRailItemStyles = variants(ROW, {
  variants: {
    active: { true: "", false: "" },
    collapsed: {
      true: "group h-14 flex-col justify-center gap-0.5 self-stretch rounded",
      false: "min-h-11.5 gap-3 px-3.5 py-1",
    },
  },
  compoundVariants: [
    { collapsed: false, active: true, className: "bg-surface-inset" },
    {
      collapsed: false,
      active: false,
      className: "active:bg-surface-inset web:hover:bg-surface-inset",
    },
  ],
  defaultVariants: { active: false, collapsed: false },
});

/** The 52 by 32 pill behind a folded area's icon: one step in on the open one, as on a phone's tab. */
export const navRailCollapsedPillStyles = variants(
  ["relative flex h-8 w-13 items-center justify-center rounded", PRESSED],
  {
    variants: {
      active: {
        true: "bg-surface-inset",
        false: "group-active:bg-surface-inset web:group-hover:bg-surface-inset",
      },
    },
    defaultVariants: { active: false },
  },
);

export type NavRailItemStyleProps = VariantProps<typeof navRailItemStyles>;

/** A page inside the open area: a 44 target, its words under the area's words. */
export const navRailPageStyles = `${ROW} min-h-touch pl-11.5 pr-3.5 active:bg-surface-inset web:hover:bg-surface-inset`;

/** What opens and closes the whole menu: a 44 circle by the wordmark. */
export const navRailToggleStyles = [
  "flex h-touch w-touch items-center justify-center rounded-full border border-transparent",
  "active:bg-surface-inset web:hover:bg-surface-inset",
  PRESSED,
  focusRingStyles,
].join(" ");

/** Where a count rides on a folded area: over the icon's top-right corner, as on a phone's tab. It grows away from it. */
export const navRailCollapsedBadgeStyles = "absolute -top-1 left-8";

/**
 * Where the list hides areas or pages: a strip at that end with an arrow, in the rail's own colour so
 * no half a row shows beside it. Absolute, over the list, which scrolls under it.
 */
export const navRailMoreStyles = variants(
  "absolute inset-x-0 h-touch items-center justify-center",
  {
    variants: { side: { start: "top-0", end: "bottom-0" }, tone: RAIL_TONE },
    defaultVariants: { tone: "card" },
  },
);
