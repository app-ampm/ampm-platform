/** Each wedding function's own colour. It marks that function and nothing else. */
export const functionMarkStyles = {
  mehendi: "text-function-mehendi",
  haldi: "text-function-haldi",
  sangeet: "text-function-sangeet",
  wedding: "text-function-wedding",
} as const;

export type WeddingFunction = keyof typeof functionMarkStyles;

/** A mark in a line of text, in a list, and beside a name with a second line under it. */
export const functionMarkSizes = {
  sm: { width: 22, height: 27 },
  md: { width: 24, height: 30 },
  lg: { width: 34, height: 42 },
} as const;

export type FunctionMarkSize = keyof typeof functionMarkSizes;
