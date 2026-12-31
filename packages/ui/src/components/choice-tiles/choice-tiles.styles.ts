import { variants } from "../../lib/variants";
import { focusRingStyles } from "../../lib/surface-styles";

/**
 * One tile: a step in from what it stands on, and in the text's own colour once it is chosen, as a view of a list is
 * (FilterChip), so it reads the same on a light page and at night.
 */
export const choiceTileStyles = variants(
  [
    "min-h-14 w-full flex-1 items-center justify-center gap-1 rounded border px-1.5 py-2.5",
    "web:cursor-pointer web:transition-colors web:duration-fast web:motion-reduce:transition-none",
    focusRingStyles,
  ],
  {
    variants: {
      chosen: {
        true: "border-brand bg-highlight",
        false: "border-strong bg-transparent web:hover:bg-surface-inset/80",
      },
      /** Taller where a drawing stands over the word. */
      hasIcon: { true: "min-h-18", false: "" },
    },
    defaultVariants: { chosen: false, hasIcon: false },
  },
);
