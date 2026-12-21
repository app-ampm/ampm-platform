import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles } from "../glass-panel/glass-panel.styles";

/**
 * A choice already made, waiting to be changed: what it is over what was chosen, behind an icon.
 *
 *   row   48 tall in a phone's card, the icon in a round well and a chevron at the end
 *   bar   66 tall in a desk's search bar, the icon alone
 *
 * The website's search bars reuse the recipe on a `<button>`, which is why the base carries `flex`.
 */
export const choiceRowStyles = variants(
  [
    "flex min-w-0 flex-row items-center gap-3 border border-transparent text-left",
    "active:bg-primary/8 web:cursor-pointer web:transition-colors web:duration-fast web:hover:bg-primary/8",
    "web:motion-reduce:transition-none",
    focusRingStyles,
  ],
  {
    variants: {
      look: {
        row: "min-h-12 rounded",
        bar: "min-h-16.5 flex-1 rounded-full px-4.5",
      },
    },
    defaultVariants: { look: "row" },
  },
);

/** The round well behind a row's icon, one step in from the card. */
export const choiceRowWellStyles =
  "flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface-inset";

export type ChoiceRowLook = NonNullable<VariantProps<typeof choiceRowStyles>["look"]>;
