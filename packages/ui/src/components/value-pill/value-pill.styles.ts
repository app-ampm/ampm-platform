import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles } from "../../lib/surface-styles";

/**
 * A choice over a list with its value inside it ("Stage All"), as wide as its words. It stands among the filter chips and
 * looks like one: a line with the page behind it, and brown with a gold line once it narrows the list.
 */
export const valuePillStyles = variants(
  [
    "min-h-touch min-w-0 max-w-full flex-row items-center gap-2 self-start rounded-full border-1.5 px-4 md:min-h-12 md:px-5",
    "web:cursor-pointer web:transition-colors web:duration-fast web:motion-reduce:transition-none",
    focusRingStyles,
  ],
  {
    variants: {
      isOn: {
        true: "border-brand bg-highlight",
        false: "border-strong bg-transparent active:bg-surface-inset web:hover:bg-surface-inset",
      },
    },
    defaultVariants: { isOn: false },
  },
);

export type ValuePillStyleProps = VariantProps<typeof valuePillStyles>;
