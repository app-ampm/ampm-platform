import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles } from "../../lib/surface-styles";

/**
 * A choice already made, waiting to be changed: what it is over what was chosen (AHomeSub's "Where", "Nights",
 * "Guests"), on the ivory card of a search.
 *
 *   row   one of two beside each other in a phone's card
 *   bar   one of several across a desk's
 */
export const choiceRowStyles = variants(
  [
    "flex min-w-0 grow flex-col justify-center rounded-xs border border-transparent text-left",
    "active:bg-primary/8 web:cursor-pointer web:transition-colors web:duration-fast web:hover:bg-primary/8",
    "web:motion-reduce:transition-none",
    focusRingStyles,
  ],
  {
    variants: {
      look: {
        row: "min-h-13 basis-30 px-2 py-1",
        bar: "min-h-13 shrink basis-0 px-3.5",
      },
    },
    defaultVariants: { look: "row" },
  },
);

export type ChoiceRowLook = NonNullable<VariantProps<typeof choiceRowStyles>["look"]>;
