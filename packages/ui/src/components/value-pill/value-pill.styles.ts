import { variants, type VariantProps } from "../../lib/variants";
import { focusRingStyles } from "../../lib/surface-styles";

/**
 * A choice over a list with its value inside it ("Stage All"), as wide as its words. It stands beside the
 * `search` field and takes its frame: 50 tall, cream with a line on day. A choice that narrows the list has
 * the edge of the page's ink, so what is on can be seen without reading each.
 */
export const valuePillStyles = variants(
  [
    "min-h-12.5 min-w-0 max-w-full flex-row items-center gap-2 self-start rounded-full border-1.5 px-4.5",
    "web:cursor-pointer web:transition-colors web:duration-fast web:motion-reduce:transition-none",
    focusRingStyles,
  ],
  {
    variants: {
      ground: {
        night: "bg-track active:bg-surface-inset web:hover:bg-surface-inset",
        day: "bg-field active:bg-surface-inset web:hover:bg-surface-inset",
      },
      isOn: { true: "border-primary", false: "" },
    },
    compoundVariants: [
      { ground: "night", isOn: false, className: "border-transparent" },
      { ground: "day", isOn: false, className: "border-field-line" },
    ],
    defaultVariants: { ground: "night", isOn: false },
  },
);

export type ValuePillStyleProps = VariantProps<typeof valuePillStyles>;
