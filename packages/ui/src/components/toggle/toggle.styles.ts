import { spacingPx } from "@ampm/tokens";

import { variants, type VariantProps } from "../../lib/variants";
import { groupFocusRingStyles } from "../../lib/surface-styles";

/** The whole row is the pressable: the label and description, then the switch at its end. */
export const toggleRowStyles = variants(
  "group flex min-h-touch flex-row items-center gap-3 web:outline-none",
  {
    variants: {
      disabled: { true: "web:cursor-not-allowed", false: "web:cursor-pointer" },
    },
    defaultVariants: { disabled: false },
  },
);

/**
 * The 52 × 32 track: deep peacock when on, the field edge's colour when off, and the ring on keyboard
 * focus (web). Disabled dims the whole switch.
 */
export const toggleTrackStyles = variants(
  [
    "h-8 w-13 items-center justify-center rounded-full",
    "web:transition-colors web:duration-fast web:motion-reduce:transition-none",
    groupFocusRingStyles,
  ],
  {
    variants: {
      on: { true: "bg-brand", false: "bg-field-edge" },
      disabled: { true: "opacity-45", false: "" },
    },
    compoundVariants: [
      { on: true, disabled: false, className: "web:group-hover:bg-brand/90" },
      { on: false, disabled: false, className: "web:group-hover:bg-field-edge/85" },
    ],
    defaultVariants: { on: false, disabled: false },
  },
);

/** The 24 knob, 4 in from every edge: pearl, on or off. */
export const toggleKnobStyles = variants("h-6 w-6 rounded-full", {
  variants: { on: { true: "bg-brand-ink", false: "bg-highlight-deep-ink" } },
  defaultVariants: { on: false },
});

/**
 * How far the centred knob slides either way: half of the track's width less its height (w-13, h-8),
 * which keeps the inset even. Read from the same spacing tokens as the classes; the track measures
 * itself once laid out, so a scaled root font size on the web keeps the inset even too.
 */
export const TOGGLE_KNOB_TRAVEL = (spacingPx["13"] - spacingPx["8"]) / 2;

export type ToggleTrackStyleProps = VariantProps<typeof toggleTrackStyles>;
