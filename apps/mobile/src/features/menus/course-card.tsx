import type { ReactNode } from "react";

import type { ComparedCourse } from "@ampm/core";

import { Panel } from "@/components/panel";

import { CourseDishes, type CourseDishesProps } from "./course-dishes";

export interface CourseCardProps extends Pick<CourseDishesProps, "onDish" | "testID"> {
  readonly course: ComparedCourse;
  /** Under the course's name: what can be done with it. */
  readonly actions?: ReactNode;
}

/**
 * One course of a menu on a card of paper, dish under dish (Portal-Menu).
 *
 *   <CourseCard course={course} />
 */
export function CourseCard({ course, onDish, actions, testID }: CourseCardProps) {
  return (
    <Panel title={course.name} trailing={actions} className="grow" testID={testID}>
      <CourseDishes dishes={course.dishes} onDish={onDish} testID={testID} />
    </Panel>
  );
}
