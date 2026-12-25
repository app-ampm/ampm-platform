import type { MenuCourses, MenuDish } from "./schemas/menus";

/** What is different about a dish since the version before. */
export type DishChange = "new" | "changed";

export interface ComparedDish {
  readonly dish: MenuDish;
  /** Null for a dish that is as it was. */
  readonly change: DishChange | null;
}

export interface ComparedCourse {
  readonly name: string;
  readonly dishes: readonly ComparedDish[];
}

/** A version beside the one before it. */
export interface ComparedMenu {
  readonly courses: readonly ComparedCourse[];
  /** The dishes that are no longer on it, in the order they were. */
  readonly gone: readonly MenuDish[];
  /** How many dishes on it are marked: new, or changed. Those that are gone are told apart. */
  readonly count: number;
}

interface Placed {
  readonly course: string;
  readonly dish: MenuDish;
}

const key = (name: string): string => name.trim().toLocaleLowerCase("en-IN");

const placed = (courses: MenuCourses): Placed[] =>
  courses.flatMap(({ name, dishes }) => dishes.map((dish) => ({ course: name, dish })));

const isSameDish = (a: MenuDish, b: MenuDish): boolean =>
  a.name === b.name &&
  a.description === b.description &&
  a.food === b.food &&
  a.isLiveCounter === b.isLiveCounter &&
  [...a.marks].sort().join() === [...b.marks].sort().join();

/** Takes the first that fits out of those still to be found again. */
function take(left: Placed[], fits: (placed: Placed) => boolean): Placed | undefined {
  const at = left.findIndex(fits);
  return at < 0 ? undefined : left.splice(at, 1)[0];
}

/**
 * What a version of a menu changes about the one before it, dish by dish (App-Menu, Portal-Menu: "New", "Changed"). A
 * dish is the same one while it keeps its name, whatever its course; with another name it is another dish. The order the
 * dishes stand in is no change.
 *
 * @example
 * compareMenus(before, after).count; // 3
 */
export function compareMenus(before: MenuCourses, after: MenuCourses): ComparedMenu {
  const left = placed(before);
  const now = placed(after);
  // Those that stayed in their course are found first: "Naan" in two courses is two dishes.
  const stayed = now.map(({ course, dish }) =>
    take(left, (was) => key(was.course) === key(course) && key(was.dish.name) === key(dish.name)),
  );
  const changes = now.map(({ dish }, index): DishChange | null => {
    const own = stayed[index];
    if (own) return isSameDish(own.dish, dish) ? null : "changed";
    return take(left, (was) => key(was.dish.name) === key(dish.name)) ? "changed" : "new";
  });
  let next = 0;
  const courses = after.map(({ name, dishes }) => ({
    name,
    dishes: dishes.map((dish) => ({ dish, change: changes[next++] ?? null })),
  }));
  const gone = left.map(({ dish }) => dish);
  return { courses, gone, count: changes.filter(Boolean).length };
}
