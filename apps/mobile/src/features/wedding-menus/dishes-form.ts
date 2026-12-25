import {
  MAX_MENU_COURSES,
  MAX_MENU_DISHES,
  type DishFood,
  type DishMark,
  type MenuCourses,
  type MenuDish,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { dishesWords } from "@/features/menus/menu-look";

import { courseNamed, withDish, type DishPlace } from "./courses";
import { dishCount } from "./menus.format";

/* What the forms for a menu's courses and dishes hold and send (TW-35, D-379). No fetching, no rendering. */

export const COURSE_MAX = 80;
export const DISH_MAX = 120;
export const DESCRIPTION_MAX = 200;

const clean = (text: string): string => withoutNul(text).trim();

/* Several dishes at once, one on each line. */

export interface DishesDraft {
  /** The course they go to; written for a new one. */
  readonly course: string;
  readonly text: string;
  readonly food: DishFood;
}

export const draftForDishes = (course: string | null): DishesDraft => ({
  course: course ?? "",
  text: "",
  food: "veg",
});

/** "1. ", "- " and the like, which a list pasted from a hotel's file begins its lines with. */
const BULLET = /^(?:[-–—•*·]|\d{1,3}[.)])\s+/;
/** What parts a dish from what is in it: a dash with room round it, or a colon. */
const PARTED = /\s+[-–—]\s+|:\s+/;

/**
 * The dishes somebody typed or pasted, one on each line, with what is in each after a dash.
 *
 * @example
 * dishesFrom("Paneer tikka - Mint chutney\nCorn seekh", "veg"); // two dishes, the first with "Mint chutney" in it
 */
export function dishesFrom(text: string, food: DishFood): readonly MenuDish[] {
  const lines = withoutNul(text)
    .split(/\r?\n/)
    .map((line) => line.trim().replace(BULLET, "").trim())
    .filter(Boolean);
  return lines.map((line) => {
    const at = PARTED.exec(line);
    const name = at ? line.slice(0, at.index).trim() : line;
    const description = at ? textOrNull(line.slice(at.index + at[0].length)) : null;
    return { name, description, food, marks: [], isLiveCounter: false };
  });
}

function dishFault({ name, description }: Pick<MenuDish, "name" | "description">) {
  if (name === "") return "Name the dish";
  if (name.length > DISH_MAX) return `“${name.slice(0, 30)}…” is too long for a dish’s name`;
  const isLong = (description?.length ?? 0) > DESCRIPTION_MAX;
  return isLong ? `Say less about ${name}: ${DESCRIPTION_MAX} letters at most` : undefined;
}

export type DishesErrors = Readonly<Record<"course" | "text", string | undefined>>;
export const DISHES_LABELS = { course: "Course", text: "Dishes" } as const;
export const DISHES_ORDER = ["course", "text"] as const;

function newCourseFault(courses: MenuCourses, name: string): string | undefined {
  if (name === "") return "Name the course";
  if (courseNamed(courses, name) >= 0) return "The menu has this course. Add them there";
  const isFull = courses.length >= MAX_MENU_COURSES;
  return isFull ? `A menu has ${MAX_MENU_COURSES} courses at most` : undefined;
}

/** What is wrong with dishes about to be added; `isNew` when their course is new too. */
export function checkDishes(
  courses: MenuCourses,
  { course, text, food }: DishesDraft,
  isNew: boolean,
): DishesErrors {
  const dishes = dishesFrom(text, food);
  const isTooMany = dishCount(courses) + dishes.length > MAX_MENU_DISHES;
  return {
    course: isNew ? newCourseFault(courses, clean(course)) : undefined,
    text:
      dishes.length === 0
        ? "Write one dish at least"
        : (dishes.map(dishFault).find(Boolean) ??
          (isTooMany ? `A menu has ${dishesWords(MAX_MENU_DISHES)} at most` : undefined)),
  };
}

/* One dish. */

export interface DishDraft {
  readonly name: string;
  readonly description: string;
  readonly food: DishFood;
  readonly marks: readonly DishMark[];
  readonly isLiveCounter: boolean;
  /** The places of the course it goes in and of itself in that, as a list's choice holds them. */
  readonly course: string;
  readonly place: string;
}

/** A dish of the menu, as its sheet is opened on it. */
export interface OpenedDish {
  readonly courses: MenuCourses;
  readonly at: DishPlace;
}

const EMPTY: MenuDish = {
  name: "",
  description: null,
  food: "veg",
  marks: [],
  isLiveCounter: false,
};

export const dishAt = ({ courses, at }: OpenedDish): MenuDish =>
  courses[at.course]?.dishes[at.dish] ?? EMPTY;

export function draftFromDish(opened: OpenedDish | null): DishDraft {
  const { name, description, food, marks, isLiveCounter } = opened ? dishAt(opened) : EMPTY;
  return {
    name,
    description: description ?? "",
    food,
    marks,
    isLiveCounter,
    course: String(opened?.at.course ?? 0),
    place: String(opened?.at.dish ?? 0),
  };
}

export type DishErrors = Readonly<Record<"name", string | undefined>>;
export const DISH_LABELS = { name: "Dish" } as const;
export const DISH_ORDER = ["name"] as const;

export const checkDish = ({ name, description }: DishDraft): DishErrors => ({
  name: dishFault({ name: clean(name), description: textOrNull(withoutNul(description)) }),
});

/** What a dish with meat, fish or egg in it can never be said to be. */
const VEG_ONLY: readonly DishMark[] = ["jain", "vegan"];
const DISH_MARKS: readonly DishMark[] = ["jain", "vegan", "gluten_free", "contains_nuts"];

/** What can be said of a dish, in one order. */
export const marksFor = (food: DishFood): readonly DishMark[] =>
  food === "veg" ? DISH_MARKS : DISH_MARKS.filter((mark) => !VEG_ONLY.includes(mark));

export const withMark = (
  marks: readonly DishMark[],
  mark: DishMark,
  isOn: boolean,
): readonly DishMark[] =>
  DISH_MARKS.filter((each) => (each === mark ? isOn : marks.includes(each)));

/** The menu with the dish as its sheet has it now. */
export const coursesWith = ({ courses, at }: OpenedDish, draft: DishDraft): MenuCourses =>
  withDish(
    courses,
    at,
    {
      name: clean(draft.name),
      description: textOrNull(withoutNul(draft.description)),
      food: draft.food,
      marks: marksFor(draft.food).filter((mark) => draft.marks.includes(mark)),
      isLiveCounter: draft.isLiveCounter,
    },
    { course: Number(draft.course), dish: Number(draft.place) },
  );

/**
 * Where one thing can stand among others in their order: "First", then after each of them. `others` leaves it out.
 *
 * @example
 * placesAmong(["Dal makhani", "Naan"]); // First, After Dal makhani, After Naan
 */
export const placesAmong = (others: readonly string[]): readonly SelectOption<string>[] => [
  { value: "0", label: "First" },
  ...others.map((name, index) => ({ value: String(index + 1), label: `After ${name}` })),
];

/** The dishes of the course it is to go in, without the dish itself. */
export const dishesAround = ({ courses, at }: OpenedDish, course: string): readonly string[] =>
  (courses[Number(course)]?.dishes ?? [])
    .filter((_dish, index) => Number(course) !== at.course || index !== at.dish)
    .map(({ name }) => name);

export const courseChoices = (courses: MenuCourses): readonly SelectOption<string>[] =>
  courses.map(({ name }, index) => ({ value: String(index), label: name }));

/* One course. */

export interface CourseDraft {
  readonly name: string;
  readonly place: string;
}

export interface OpenedCourse {
  readonly courses: MenuCourses;
  readonly at: number;
}

export const draftFromCourse = (opened: OpenedCourse | null): CourseDraft => ({
  name: opened?.courses[opened.at]?.name ?? "",
  place: String(opened?.at ?? 0),
});

export const COURSE_LABELS = { name: "Course" } as const;
export const COURSE_ORDER = ["name"] as const;

export function checkCourse({ courses, at }: OpenedCourse, { name }: CourseDraft): DishErrors {
  const named = courseNamed(courses, name);
  if (clean(name) === "") return { name: "Name the course" };
  return {
    name: named >= 0 && named !== at ? "The menu has another course of this name" : undefined,
  };
}
