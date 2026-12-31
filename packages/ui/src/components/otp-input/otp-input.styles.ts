import { variants, type VariantProps } from "../../lib/variants";

/** The row of cells, 8 apart. */
export const otpRowStyles = "flex flex-row gap-2";

/**
 * One cell of the code, the six sharing the width at radius 16. `boxes`, a phone's, are 58 tall: a cell
 * with its digit is filled in (midnight on paper, pearl on night), the cell the next digit goes into has
 * the focus line, an empty one the field's edge. `field`, a desktop's, are six cream fields 66 tall. An
 * error turns every line the alert colour and keeps the digits.
 */
export const otpCellStyles = variants(
  "min-w-0 flex-1 items-center justify-center rounded border-1.5",
  {
    variants: {
      look: { boxes: "h-14.5", field: "h-16.5 rounded-md" },
      state: {
        empty: "border-field-edge bg-transparent",
        filled: "border-field-line bg-field",
        active: "border-focus bg-surface-elevated web:shadow-halo",
        error: "border-alert bg-surface-elevated",
        disabled: "border-dashed border-field-edge bg-transparent",
      },
    },
    compoundVariants: [
      { look: "field", state: ["empty", "filled"], className: "border-field-line bg-field" },
      { look: "field", state: ["active", "error"], className: "bg-field" },
    ],
    defaultVariants: { look: "boxes", state: "empty" },
  },
);

/** The digit in a cell: Cormorant Garamond at 30 in a box, Manrope 800 in a field, in the ink of the cell's fill. */
export const otpDigitStyles = variants("text-3xl", {
  variants: {
    look: { boxes: "", field: "font-sans-semibold tabular-nums web:font-semibold" },
    state: {
      empty: "text-primary",
      filled: "text-primary",
      active: "text-primary",
      error: "text-primary",
      disabled: "text-muted",
    },
  },
  compoundVariants: [
    { look: "field", state: ["filled", "active", "error"], className: "text-field-ink" },
  ],
  defaultVariants: { look: "boxes", state: "empty" },
});

/**
 * The one real field, laid over the cells. Opacity 5, not 0: iOS neither hit-tests nor reads out a
 * view under 1% opacity, so a fully transparent field could not be tapped or found by VoiceOver.
 * Its own text is transparent, so only the cells show the code.
 */
export const otpFieldStyles = "absolute inset-0 text-primary/0 opacity-5 web:outline-none";

export type OtpCellState = NonNullable<VariantProps<typeof otpCellStyles>["state"]>;
export type OtpLook = NonNullable<VariantProps<typeof otpCellStyles>["look"]>;
