import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles } from "../../lib/surface-styles";

/**
 * The phone's tab bar (docs/design/dusk.md §4): docked along the bottom under a rule, its
 * tabs sharing the width. The home indicator's room is a run-time style,
 * because the inset is.
 */
export const tabBarStyles = variants(
  "on-night flex flex-row border-t border-subtle bg-surface px-2 pt-1.5",
  {
    variants: {
      docked: {
        // Absolute: the content scrolls behind the bar instead of ending above it.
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

/** The 52 by 32 pill behind a tab's icon: brown on the tab that is open. */
export const tabBarPillStyles = variants(
  "relative flex h-8 w-13 items-center justify-center rounded web:transition-colors web:duration-base web:motion-reduce:transition-none",
  {
    variants: {
      state: {
        active: "",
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
  active: "accent",
  inactive: "body",
  locked: "inherit",
} as const satisfies Record<TabBarItemState, "accent" | "body" | "inherit">;

/**
 * The muted tone, readable on the bar: what isn't open yet, in the tab bar and in the client's top navigation. It
 * opens a page, so its name has to be read; the lock on its icon says the rest.
 */
export const tabBarLockedText = "text-primary/70";

/**
 * Where a count rides on a tab: over the icon's top-right corner. It starts there and grows away from the icon, so that
 * "12" hides no more of it than "3". Absolute, so it never moves the icon.
 */
export const tabBarBadgeStyles = "absolute -top-1 left-8";
