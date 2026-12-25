/** Each wedding function's own colour. It marks that function and nothing else. */
export const functionMarkStyles = {
  mehendi: "text-function-mehendi",
  haldi: "text-function-haldi",
  sangeet: "text-function-sangeet",
  wedding: "text-function-wedding",
} as const;

export type WeddingFunction = keyof typeof functionMarkStyles;

/** A function's colour: one of the four, or the deep peacock the rest share (a reception, a brunch). */
export type FunctionColour = WeddingFunction | "other";

export const functionColourStyles = {
  ...functionMarkStyles,
  other: "text-highlight-deep",
} as const satisfies Record<FunctionColour, string>;

/** Each colour as the ground its words stand on. */
export const functionSurfaceStyles = {
  mehendi: "bg-function-mehendi",
  haldi: "bg-function-haldi",
  sangeet: "bg-function-sangeet",
  wedding: "bg-function-wedding",
  other: "bg-highlight-deep",
} as const satisfies Record<FunctionColour, string>;

/** The scope that makes words readable on each colour. */
export const functionScopeStyles = {
  mehendi: "on-mehendi",
  haldi: "on-haldi",
  sangeet: "on-sangeet",
  wedding: "on-wedding",
  other: "on-peacock",
} as const satisfies Record<FunctionColour, string>;

/** A mark in a line of text, in a list, and beside a name with a second line under it. */
export const functionMarkSizes = {
  sm: { width: 22, height: 27 },
  md: { width: 24, height: 30 },
  lg: { width: 34, height: 42 },
} as const;

export type FunctionMarkSize = keyof typeof functionMarkSizes;
