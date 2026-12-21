import type { Hex } from "./colors";

/**
 * The colours of AMPM's logo: its gold, pale at the upper left and bronze at the lower right, on near-black.
 * They belong to the logo, its icons and the opening animation, and to nothing else: an interface colour
 * comes from `colors`.
 */
export const logoColors = {
  ink: "#0C0C0C",
  /** The star alone, on the splash screen and between the halves. */
  star: "#EBCB95",
  /** The gradient's stops: where each falls, from 0 to 1, and its colour. */
  gold: [
    [0, "#FAE8C5"],
    [0.28, "#EFD09C"],
    [0.5, "#E2B97F"],
    [0.67, "#CDA269"],
    [0.83, "#B48A56"],
    [1, "#A0784A"],
  ],
  /** The line the gradient runs along, in the logo's units. */
  goldFrom: [-125.6, -94.2],
  goldTo: [162.5, 121.9],
} as const satisfies {
  readonly ink: Hex;
  readonly star: Hex;
  readonly gold: readonly (readonly [number, Hex])[];
  readonly goldFrom: readonly [number, number];
  readonly goldTo: readonly [number, number];
};
