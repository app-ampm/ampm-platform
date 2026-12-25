/** What the mark says: vegetarian, or not. */
export type FoodKind = "veg" | "non_veg";

/** The square's line, on cream so that it reads on any ground. */
export const foodFrameStyles = {
  veg: "border-food-veg",
  non_veg: "border-food-non-veg",
} as const satisfies Record<FoodKind, string>;

/** The colour of what stands in it. */
export const foodInkStyles = {
  veg: "text-food-veg",
  non_veg: "text-food-non-veg",
} as const satisfies Record<FoodKind, string>;

export const FOOD_SHAPE_SIZE = 10;

/** A dot, or a triangle, so that the two differ in more than their colour. */
export const FOOD_SHAPES = {
  veg: "M1 5a4 4 0 1 0 8 0a4 4 0 1 0 -8 0Z",
  non_veg: "M5 1L9.5 9L0.5 9Z",
} as const satisfies Record<FoodKind, string>;
