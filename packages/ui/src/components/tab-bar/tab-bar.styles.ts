import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles } from "../../lib/surface-styles";

/**
 * The phone's tab bar (docs/design/festival-night.md §5): a night card docked along the bottom, 26 round
 * at its top corners only, whose tabs share the width. The home indicator's room is a run-time style,
 * because the inset is.
 */
export const tabBarStyles = variants(
  "on-night flex flex-row rounded-t-bar bg-surface-elevated px-2 pt-2",
  {
    variants: {
      docked: {
        // Absolute: the content scrolls behind the bar's round corners instead of ending above them.
        true: "absolute inset-x-0 bottom-0 z-sticky",
        false: "self-stretch",
      },
    },
    defaultVariants: { docked: true },
  },
);

export type TabBarStyleProps = VariantProps<typeof tabBarStyles>;

/** One tab: 56 tall, an equal share of the bar, the icon over its label. */
export const tabBarItemStyles = [
  "flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded",
  focusRingStyles,
].join(" ");

/** The 52 by 32 pill behind a tab's icon: peacock on the tab that is open. */
export const tabBarPillStyles = variants(
  "relative flex h-8 w-13 items-center justify-center rounded-full web:transition-colors web:duration-base web:motion-reduce:transition-none",
  {
    variants: {
      state: {
        active: "bg-highlight",
        inactive: "group-active:bg-surface-inset web:group-hover:bg-surface-inset",
        locked: "group-active:bg-surface-inset web:group-hover:bg-surface-inset",
      },
    },
    defaultVariants: { state: "inactive" },
  },
);

export type TabBarItemState = NonNullable<VariantProps<typeof tabBarPillStyles>["state"]>;

/** The label and the icon per state; a locked tab is quieter and shows a lock. */
export const tabBarLabelTone = {
  active: "primary",
  inactive: "body",
  locked: "inherit",
} as const satisfies Record<TabBarItemState, "primary" | "body" | "inherit">;

/**
 * Pearl 70%, 7 to 1 on the bar: what isn't open yet, in the tab bar and in the client's top navigation. It
 * opens a page, so its name has to be read; the lock on its icon says the rest.
 */
export const tabBarLockedText = "text-primary/70";

/** Where a count rides on a tab: the pill's top-right corner. Absolute, so it never moves the icon. */
export const tabBarBadgeStyles = "absolute -top-1 right-0.5";
