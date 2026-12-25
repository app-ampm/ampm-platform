import { View } from "react-native";

import type { ComparedCourse } from "@ampm/core";

import { DishRow } from "./dish-row";

export interface CourseDishesProps {
  readonly dishes: ComparedCourse["dishes"];
  /** Opens the dish at this place to change it; left out where the menu is only read. */
  readonly onDish?: ((place: number) => void) | undefined;
  readonly testID?: string | undefined;
}

/**
 * The dishes of one course, one under another.
 *
 *   <CourseDishes dishes={course.dishes} />
 */
export const CourseDishes = ({ dishes, onDish, testID }: CourseDishesProps) => (
  <View role="list">
    {dishes.map((compared, place) => (
      <DishRow
        // A menu can serve one dish twice, so its place is part of what it is.
        key={`${compared.dish.name}-${place}`}
        compared={compared}
        onChange={onDish ? () => onDish(place) : undefined}
        testID={testID ? `${testID}-dish-${place}` : undefined}
      />
    ))}
  </View>
);
