import { variants, type VariantProps } from "../../lib/variants";

/** The row of cells, 8 apart. */
export const otpRowStyles = "flex flex-row gap-2";

/**
 * One cell of the code, the six sharing the width: 58 tall, 64 at a desk. A cell with its digit is a step lighter, the one
 * the next digit goes into has the gold line, an empty one a plain line. An error turns every line the alert colour and
 * keeps the digits.
 */
export const otpCellStyles = variants(
  "h-14.5 min-w-0 flex-1 items-center justify-center rounded-md border md:h-16",
  {
    variants: {
      state: {
        empty: "border-field-line bg-transparent",
        filled: "border-field-line bg-surface-elevated",
        active: "border-focus bg-transparent",
        error: "border-alert bg-surface-elevated",
        disabled: "border-dashed border-field-edge bg-transparent",
      },
    },
    defaultVariants: { state: "empty" },
  },
);

/** The digit in a cell: Manrope 500 at 26. */
export const otpDigitStyles = variants("text-2xl lg:text-2xl", {
  variants: {
    state: {
      empty: "text-primary",
      filled: "text-primary",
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
