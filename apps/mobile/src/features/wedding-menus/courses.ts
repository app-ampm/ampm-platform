import type { MenuCourses, MenuDish } from "@ampm/core";

/*
 * A draft's courses with one thing changed (TW-35, D-379): the server takes the whole menu at a time, so each sheet
 * works out what it is to be. A course that has lost its last dish goes with it. No fetching, no rendering.
 */

type Course = MenuCourses[number];

/** Where a dish stands: its course's place on the menu, and its own in that. */
export interface DishPlace {
  readonly course: number;
  readonly dish: number;
}

/** A list with one of its things taken out and set down so that it is at `to`. */
export function movedTo<T>(list: readonly T[], from: number, to: number): T[] {
  const moved = list[from];
  const rest = list.filter((_each, index) => index !== from);
  return moved === undefined ? rest : [...rest.slice(0, to), moved, ...rest.slice(to)];
}

const isSameName = (a: string, b: string): boolean =>
  a.trim().toLocaleLowerCase("en-IN") === b.trim().toLocaleLowerCase("en-IN");

/** The place of the course with this name, however it is written; -1 while there is none. */
export const courseNamed = (courses: MenuCourses, name: string): number =>
  courses.findIndex((course) => isSameName(course.name, name));

const withCourse = (courses: MenuCourses, at: number, dishes: readonly MenuDish[]): MenuCourses =>
  courses.map((course, index) => (index === at ? { ...course, dishes: [...dishes] } : course));

const withoutEmpty = (courses: MenuCourses): MenuCourses =>
  courses.filter(({ dishes }) => dishes.length > 0);

/** The menu with these dishes at the end of a course, which is begun when there is none of that name. */
export function withDishes(
  courses: MenuCourses,
  name: string,
  dishes: readonly MenuDish[],
): MenuCourses {
  const at = courseNamed(courses, name);
  const course = courses[at];
  if (!course) return [...courses, { name: name.trim(), dishes: [...dishes] }];
  return withCourse(courses, at, [...course.dishes, ...dishes]);
}

/** The menu with a dish written anew, in the place it is to stand. */
export function withDish(
  courses: MenuCourses,
  from: DishPlace,
  dish: MenuDish,
  to: DishPlace,
): MenuCourses {
  const old = courses[from.course]?.dishes ?? [];
  if (to.course === from.course) {
    const written = old.map((each, index) => (index === from.dish ? dish : each));
    return withCourse(courses, from.course, movedTo(written, from.dish, to.dish));
  }
  const left = old.filter((_each, index) => index !== from.dish);
  const next = courses[to.course]?.dishes ?? [];
  const joined = [...next.slice(0, to.dish), dish, ...next.slice(to.dish)];
  return withoutEmpty(withCourse(withCourse(courses, from.course, left), to.course, joined));
}

export const withoutDish = (courses: MenuCourses, { course, dish }: DishPlace): MenuCourses =>
  withoutEmpty(
    withCourse(
      courses,
      course,
      (courses[course]?.dishes ?? []).filter((_each, index) => index !== dish),
    ),
  );

/** The menu with a course called something else, or somewhere else among the others. */
export const withCourseAt = (
  courses: MenuCourses,
  from: number,
  name: string,
  to: number,
): MenuCourses =>
  movedTo(
    courses.map((course, index): Course => (index === from ? { ...course, name } : course)),
    from,
    to,
  );

export const withoutCourse = (courses: MenuCourses, at: number): MenuCourses =>
  courses.filter((_each, index) => index !== at);
