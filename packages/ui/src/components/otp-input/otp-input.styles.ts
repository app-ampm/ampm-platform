import { variants, type VariantProps } from "../../lib/variants";

/** The row of cells, 8 apart. */
export const otpRowStyles = "flex flex-row gap-2";

/**
 * One cell of the code: 56 tall at radius 16, the six sharing the width. A cell with its digit is filled
 * in (midnight on paper, pearl on night); the cell the next digit goes into has the focus line; an empty
 * one the field's edge; an error turns every line the alert colour and keeps the digits.
 */
export const otpCellStyles = variants(
  "h-14 min-w-0 max-w-14 flex-1 items-center justify-center rounded border-2",
  {
    variants: {
      state: {
        empty: "border-field-edge bg-transparent",
        filled: "border-primary bg-primary",
        active: "border-focus bg-field web:shadow-halo",
        error: "border-alert bg-field",
        disabled: "border-dashed border-field-edge bg-transparent",
      },
    },
    defaultVariants: { state: "empty" },
  },
);

/** The digit in a cell: Rozha One at 30, in the ink of the cell's fill. */
export const otpDigitStyles = variants("text-3xl", {
  variants: {
    state: {
      empty: "text-primary",
      filled: "text-surface",
      active: "text-primary",
      error: "text-primary",
      disabled: "text-muted",
    },
  },
  defaultVariants: { state: "empty" },
});

/**
 * The one real field, laid over the cells. Opacity 5, not 0: iOS neither hit-tests nor reads out a
 * view under 1% opacity, so a fully transparent field could not be tapped or found by VoiceOver.
 * Its own text is transparent, so only the cells show the code.
 */
export const otpFieldStyles = "absolute inset-0 text-primary/0 opacity-5 web:outline-none";

export type OtpCellState = NonNullable<VariantProps<typeof otpCellStyles>["state"]>;
