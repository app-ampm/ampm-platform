import type { ReactNode } from "react";
import { View } from "react-native";

import type { ComparedCourse } from "@ampm/core";

import { Panel } from "@/components/panel";

import { DishRow } from "./dish-row";

export interface CourseCardProps {
  readonly course: ComparedCourse;
  /** Opens the dish at this place to change it; left out where the menu is only read. */
  readonly onDish?: ((place: number) => void) | undefined;
  /** Under the course's name: what can be done with it. */
  readonly actions?: ReactNode;
  readonly testID?: string | undefined;
}

/**
 * One course of a menu on a card of paper, dish under dish (Portal-Menu).
 *
 *   <CourseCard course={course} />
 */
export function CourseCard({ course, onDish, actions, testID }: CourseCardProps) {
  return (
    <Panel title={course.name} trailing={actions} className="grow" testID={testID}>
      <View role="list">
        {course.dishes.map((compared, place) => (
          <DishRow
            // A menu can serve one dish twice, so its place is part of what it is.
            key={`${compared.dish.name}-${place}`}
            compared={compared}
            onChange={onDish ? () => onDish(place) : undefined}
            testID={testID ? `${testID}-dish-${place}` : undefined}
          />
        ))}
      </View>
    </Panel>
  );
}
