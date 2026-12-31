import { focusRingStyles } from "../../lib/surface-styles";
import { variants } from "../../lib/variants";

const PRESSED = "web:transition-colors web:duration-base web:motion-reduce:transition-none";

/** The list of a place's pages: 236 wide on the canvas, between the places and the page. */
export const pageListStyles =
  "on-night flex w-pages flex-col self-stretch border-r border-subtle bg-surface pb-5 pt-6";

/** The place's name, with the button that hides the list. */
export const pageListHeaderStyles =
  "min-h-touch flex-row items-center justify-between gap-2 pb-2 pl-6 pr-3";

/** The name of the record that is open, under the way back to them all. */
export const pageListNameStyles = "pb-2 pl-6 pr-3";

/** The name over a group of pages: Your team, Records. */
export const pageListGroupStyles = "px-3 pb-1 pt-3";

/** The line and the room over a page that stands apart from those before it. */
export const pageListApartStyles = "mt-8 border-t border-subtle pt-2";

/** The same in the row: a line between it and the page before. */
export const pageChipApartStyles = "mx-3 my-2 border-l border-subtle";

/** One page of the list: a 44 target; the open one stands one step in. */
export const pageListRowStyles = variants(
  [
    "flex min-h-touch flex-row items-center gap-2 rounded border border-transparent px-3 py-1",
    PRESSED,
    focusRingStyles,
  ],
  {
    variants: {
      active: {
        true: "bg-surface-inset",
        false: "active:bg-surface-inset web:hover:bg-surface-inset",
      },
    },
    defaultVariants: { active: false },
  },
);

/**
 * One page of the row: a pill, brown with a gold line while its page shows. Off it has no
 * card, so a page never reads as one of the filters that may stand under it.
 */
export const pageChipStyles = variants(
  [
    "flex min-h-touch flex-row items-center gap-2 rounded-full border border-transparent px-4",
    PRESSED,
    focusRingStyles,
  ],
  {
    variants: {
      active: {
        true: "border-brand bg-highlight",
        false: "active:bg-surface-elevated web:hover:bg-surface-elevated",
      },
    },
    defaultVariants: { active: false },
  },
);
