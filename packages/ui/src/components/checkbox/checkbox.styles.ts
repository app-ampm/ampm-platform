import { variants, type VariantProps } from "../../lib/variants";
import { groupFocusRingStyles } from "../../lib/surface-styles";

/**
 * The whole row is the pressable, at least 44 tall: the box, then the label and description. The
 * box sits on the first line, so a label that wraps (a consent sentence) reads from the top. With its
 * label hidden the box stands in the middle of a 44 square.
 */
export const checkboxRowStyles = variants(
  "group flex min-h-touch flex-row items-start gap-3 py-2.5 web:outline-none",
  {
    variants: {
      disabled: { true: "web:cursor-not-allowed", false: "web:cursor-pointer" },
      hideLabel: { true: "min-w-touch items-center justify-center", false: "" },
    },
    defaultVariants: { disabled: false, hideLabel: false },
  },
);

/**
 * The 26 box at radius 9: deep peacock with a pearl tick when ticked, a 2.5 line when not. An error turns
 * the line the alert colour; the web adds a hover tint and the ring on keyboard focus.
 */
export const checkboxBoxStyles = variants(
  [
    "flex h-6.5 w-6.5 items-center justify-center rounded-sm border-2.5",
    "web:transition-colors web:duration-fast web:motion-reduce:transition-none",
    groupFocusRingStyles,
  ],
  {
    variants: {
      checked: {
        true: "border-highlight-deep bg-highlight-deep",
        false: "border-strong bg-transparent",
      },
      invalid: { true: "border-alert", false: "" },
      disabled: { true: "opacity-45", false: "" },
    },
    compoundVariants: [
      { checked: false, disabled: false, className: "web:group-hover:bg-primary/8" },
      { checked: true, disabled: false, className: "web:group-hover:bg-highlight-deep/90" },
    ],
    defaultVariants: { checked: false, invalid: false, disabled: false },
  },
);

/**
 * The label and description beside the box; the 2px top keeps the first line centred on it. `flex`
 * keeps the column on the web's DOM too.
 */
export const checkboxTextStyles = "flex flex-1 flex-col gap-0.5 pt-0.5";

export type CheckboxBoxStyleProps = VariantProps<typeof checkboxBoxStyles>;
