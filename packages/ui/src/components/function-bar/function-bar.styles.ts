/** The four functions every wedding knows by name; the rest share `other` (a reception, a brunch). */
export type WeddingFunction = "mehendi" | "haldi" | "sangeet" | "wedding";
export type FunctionColour = WeddingFunction | "other";

/** The ground a function's words stand on. Dusk gives them all the same one: the name says which it is. */
export const functionSurfaceStyles = {
  mehendi: "bg-function-mehendi",
  haldi: "bg-function-haldi",
  sangeet: "bg-function-sangeet",
  wedding: "bg-function-wedding",
  other: "bg-highlight-deep",
} as const satisfies Record<FunctionColour, string>;

/** The scope that makes words readable on that ground. */
export const functionScopeStyles = {
  mehendi: "on-mehendi",
  haldi: "on-haldi",
  sangeet: "on-sangeet",
  wedding: "on-wedding",
  other: "on-peacock",
} as const satisfies Record<FunctionColour, string>;
