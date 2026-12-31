import { variants } from "../../lib/variants";

/** The outer walls. The height is the plan's own, so that a room's area says the same at every width. */
export const budgetPlanStyles =
  "relative h-80 w-full overflow-hidden border-4 border-accent md:h-96";

/** One room, with walls of its own, so that two rooms share a wall as thick as the outer one. */
export const budgetRoomStyles = "absolute border-2 border-accent bg-surface";

/** A room's name and its amount, above the part that fills. */
export const roomWordsStyles = variants("border-b border-highlight", {
  variants: {
    words: {
      full: "px-3.5 py-2.5",
      small: "px-2 py-1.5",
      line: "flex-row items-baseline gap-1.5 px-3 py-1.5",
      none: "hidden",
    },
  },
});

/** The key's three grounds: paid, approved, and what nobody has agreed to yet. */
export const roomKeyStyles = variants("h-3 w-3 shrink-0 overflow-hidden rounded-xs", {
  variants: {
    kind: {
      paid: "bg-brand",
      approved: "border border-accent",
      open: "border border-strong bg-surface",
    },
  },
});
