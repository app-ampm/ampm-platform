import type { MenuCourses } from "@ampm/core";

import type { MenuVersionRow } from "./menus.repository.js";

/** One dish as a row of its version. */
export type DishData = MenuVersionRow["dishes"][number] & { readonly sortOrder: number };

/**
 * A version's courses as its rows: one for each dish, in the order they are served.
 *
 * @example
 * toDishRows([{ name: "Sweet", dishes: [phirni] }]); // [{ sortOrder: 0, course: "Sweet", ...phirni }]
 */
export const toDishRows = (courses: MenuCourses): DishData[] =>
  courses
    .flatMap(({ name: course, dishes }) => dishes.map((dish) => ({ course, ...dish })))
    .map((dish, sortOrder) => ({ ...dish, sortOrder }));

/** The rows as courses again: a course begins where its name does. */
export function toCourses({ dishes }: Pick<MenuVersionRow, "dishes">): MenuCourses {
  const courses: MenuCourses = [];
  for (const { course, ...dish } of dishes) {
    const last = courses.at(-1);
    if (last?.name === course) last.dishes.push(dish);
    else courses.push({ name: course, dishes: [dish] });
  }
  return courses;
}
