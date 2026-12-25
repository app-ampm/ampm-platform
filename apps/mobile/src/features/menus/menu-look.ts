import {
  shortDayOfWeek,
  type ComparedDish,
  type DishChange,
  type DishFood,
  type DishMark,
  type MenuCourses,
  type MenuDish,
  type MenuListItem,
  type MenuServiceStyle,
} from "@ampm/core";

/* What a menu says of itself, to the team and to the family alike (App-Menu, Portal-Menu, D-379). No fetching. */

const STYLES: Readonly<Record<MenuServiceStyle, string>> = {
  buffet: "Buffet",
  plated: "Served at the table",
  live_counters: "Live counters",
  mixed: "Buffet and live counters",
};
export const styleName = (style: MenuServiceStyle): string => STYLES[style];

const MARKS: Readonly<Record<DishMark, string>> = {
  jain: "Jain",
  vegan: "Vegan",
  gluten_free: "Gluten free",
  contains_nuts: "Contains nuts",
};
export const markName = (mark: DishMark): string => MARKS[mark];

const FOODS: Readonly<Record<DishFood, string>> = { veg: "Veg", non_veg: "Non-veg" };
export const foodName = (food: DishFood): string => FOODS[food];

const CHANGES: Readonly<Record<DishChange, string>> = { new: "New", changed: "Changed" };
export const changeName = (change: DishChange): string => CHANGES[change];

/** What a menu says of the function it is for. */
export type ServedAt = Pick<MenuListItem["function"], "name" | "date" | "isOff">;

/** "Sangeet, Sat 13 Feb"; one that is off says so instead of its day. */
export const functionWords = ({ name, date, isOff }: ServedAt): string =>
  isOff ? `${name}, which is off` : `${name}, ${shortDayOfWeek(date)}`;

export const dishCount = (courses: MenuCourses): number =>
  courses.reduce((sum, { dishes }) => sum + dishes.length, 0);

/** "1 dish", "14 dishes". */
export const dishesWords = (count: number): string => `${count} ${count === 1 ? "dish" : "dishes"}`;

/**
 * The quiet line under a dish: what is in it, then what a guest is told of it.
 *
 * @example
 * dishDetail(dish); // "Mint chutney. Jain, contains nuts, live counter"
 */
export function dishDetail({ description, marks, isLiveCounter }: MenuDish): string | null {
  const told = [...marks.map(markName), ...(isLiveCounter ? ["Live counter"] : [])];
  const words = told.map((each, index) =>
    index === 0 ? each : each.charAt(0).toLowerCase() + each.slice(1),
  );
  return [description, words.join(", ")].filter(Boolean).join(". ") || null;
}

/** A dish as a screen reader says it, once: "Paneer tikka, veg, Mint chutney, new". */
export const dishSpoken = ({ dish, change }: ComparedDish): string =>
  [dish.name, foodName(dish.food).toLowerCase(), dishDetail(dish), change]
    .filter(Boolean)
    .join(", ");
