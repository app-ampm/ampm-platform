import { z } from "zod";

import { budgetAmount } from "./budget";
import { isoDateTime, money, optionalText, storableText, uuid } from "./common";
import { functionHeadcount } from "./guest-headcount";
import { teamVersionFields } from "./shown-versions";

/*
 * What is served at a wedding's functions, as the team prepares it (module L, TW-35, D-378). A menu is worked on
 * version by version, as a design is, and the family says yes to one version as a whole: every dish of it. How many
 * come is never the menu's to keep: it is counted from the guests' answers, for the function the menu is for.
 */

export const menuServiceStyle = z.enum(["buffet", "plated", "live_counters", "mixed"]);
export type MenuServiceStyle = z.infer<typeof menuServiceStyle>;

/** Where a menu stands, which its versions decide (permission-matrix §7). `closed` was put away. */
export const menuStatus = z.enum(["draft", "review", "approved", "closed"]);
export type MenuStatus = z.infer<typeof menuStatus>;

/** The green mark or the red one. A dish with egg in it is not vegetarian. */
export const dishFood = z.enum(["veg", "non_veg"]);
export type DishFood = z.infer<typeof dishFood>;

/** What else a guest is told of a dish. */
export const dishMark = z.enum(["jain", "vegan", "gluten_free", "contains_nuts"]);
export type DishMark = z.infer<typeof dishMark>;

/** The most menus one wedding keeps, those put away included, so that they are read in one go. */
export const MAX_WEDDING_MENUS = 60;
export const MAX_MENU_COURSES = 20;
/** Over all its courses together. */
export const MAX_MENU_DISHES = 150;

/** One dish, in the words the family reads. */
export const menuDish = z
  .object({
    name: z.string(),
    /** What is in it, or how it is made: "Mint chutney". */
    description: z.string().nullable(),
    food: dishFood,
    marks: z.array(dishMark),
    /** Cooked in front of the guests. */
    isLiveCounter: z.boolean(),
  })
  .strict();
export type MenuDish = z.infer<typeof menuDish>;

/** The dishes of a version in the order they are served, a course at a time. */
export const menuCourses = z.array(
  z.object({ name: z.string(), dishes: z.array(menuDish) }).strict(),
);
export type MenuCourses = z.infer<typeof menuCourses>;

const dishRequest = z
  .object({
    name: storableText().min(1, "Name the dish").max(120),
    description: optionalText(200).default(null),
    food: dishFood,
    marks: z
      .array(dishMark)
      .refine((marks) => new Set(marks).size === marks.length, "Each mark once")
      .default([]),
    isLiveCounter: z.boolean().default(false),
  })
  .strict()
  .refine(
    ({ food, marks }) => food === "veg" || !(marks.includes("jain") || marks.includes("vegan")),
    { path: ["marks"], message: "A dish that isn’t vegetarian can’t be Jain or vegan" },
  );

const sameName = (name: string): string => name.toLocaleLowerCase("en-IN");

const coursesRequest = z
  .array(
    z
      .object({
        name: storableText().min(1, "Name the course").max(80),
        dishes: z.array(dishRequest).min(1, "Add a dish, or take the course off"),
      })
      .strict(),
  )
  .max(MAX_MENU_COURSES, `A menu has ${MAX_MENU_COURSES} courses at most`)
  .refine(
    (courses) => new Set(courses.map(({ name }) => sameName(name))).size === courses.length,
    "Name each course once",
  )
  .refine(
    (courses) => courses.reduce((sum, { dishes }) => sum + dishes.length, 0) <= MAX_MENU_DISHES,
    `A menu has ${MAX_MENU_DISHES} dishes at most`,
  );

const named = z.object({ id: uuid, name: z.string() }).strict();

/** How many come to the menu's function, and what they eat: the numbers TW-52 shows. */
export const menuNumbers = functionHeadcount
  .pick({
    invited: true,
    coming: true,
    maybe: true,
    noReply: true,
    diets: true,
    children: true,
    infants: true,
  })
  .strict();
export type MenuNumbers = z.infer<typeof menuNumbers>;

/** Who cooks. A vendor is named only to those who may read the wedding's vendors. */
export const menuCook = z.discriminatedUnion("by", [
  z.object({ by: z.literal("hotel") }).strict(),
  z.object({ by: z.literal("vendor"), vendor: named.nullable() }).strict(),
]);
export type MenuCook = z.infer<typeof menuCook>;

const menuFields = {
  id: uuid,
  title: z.string(),
  function: named
    .extend({
      typeKey: z.string(),
      date: z.iso.date(),
      /** It was called off, or taken off the wedding: its menu goes to nobody. */
      isOff: z.boolean(),
    })
    .strict(),
  serviceStyle: menuServiceStyle,
  cook: menuCook,
  /**
   * INTERNAL: what one plate costs the family, and the line of the budget it is paid from. The family reads neither
   * here. Null for whoever has no part in the wedding's budget; a line is null for whoever may not read that one.
   */
  price: z
    .object({
      plate: money.nullable(),
      line: z.object({ id: uuid, title: z.string() }).strict().nullable(),
    })
    .strict()
    .nullable(),
  /** Null for whoever may not read headcounts, and for a function that is off. */
  numbers: menuNumbers.nullable(),
  status: menuStatus,
  /** The family can see at least one version of it. */
  isShownToFamily: z.boolean(),
  updatedAt: isoDateTime,
};

/** The version a menu stands at, as the list shows it. */
export const menuCurrentVersion = z
  .object({ ...teamVersionFields, dishCount: z.number().int().nonnegative() })
  .strict();
export type MenuCurrentVersion = z.infer<typeof menuCurrentVersion>;

/** One version with its dishes. */
export const menuVersion = z
  .object({ ...teamVersionFields, courses: menuCourses, updatedAt: isoDateTime })
  .strict();
export type MenuVersion = z.infer<typeof menuVersion>;

/** One menu as the list shows it. */
export const menuListItem = z
  .object({ ...menuFields, current: menuCurrentVersion.nullable() })
  .strict();
export type MenuListItem = z.infer<typeof menuListItem>;

/** Every menu of a wedding: those with the family first, the others by their function's day, those put away last. */
export const menuList = z.object({ items: z.array(menuListItem) }).strict();
export type MenuList = z.infer<typeof menuList>;

/** One menu with every version of it, the newest first. */
export const menuDetail = z.object({ ...menuFields, versions: z.array(menuVersion) }).strict();
export type MenuDetail = z.infer<typeof menuDetail>;

const requestFields = {
  title: storableText().min(1, "Give it a name").max(255),
  /** One menu may move to another function until the family was shown it. */
  functionId: uuid,
  serviceStyle: menuServiceStyle,
  /** The vendor of the wedding who cooks; null when the hotel does. */
  catererId: uuid.nullable(),
  platePrice: budgetAmount.nullable(),
  budgetLineId: uuid.nullable(),
};

/** Begin a menu. Nobody outside the team sees it until a version of it is shared. */
export const menuCreateRequest = z
  .object({
    ...requestFields,
    catererId: requestFields.catererId.default(null),
    platePrice: requestFields.platePrice.default(null),
    budgetLineId: requestFields.budgetLineId.default(null),
  })
  .strict();
export type MenuCreateRequest = z.infer<typeof menuCreateRequest>;
export type MenuCreateInput = z.input<typeof menuCreateRequest>;

/** Change what it is called, what it is for, who cooks, or what a plate costs. Only the fields sent change. */
export const menuUpdateRequest = z
  .object(requestFields)
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type MenuUpdateRequest = z.infer<typeof menuUpdateRequest>;

const summary = optionalText(2000);

/** Start the next version. A menu has one version in the making at a time. */
export const menuVersionCreateRequest = z
  .object({ summary: summary.default(null), courses: coursesRequest.default([]) })
  .strict();
export type MenuVersionCreateRequest = z.infer<typeof menuVersionCreateRequest>;
export type MenuVersionCreateInput = z.input<typeof menuVersionCreateRequest>;

/**
 * Change what a draft says; a version the family was shown takes no change (409). Only the fields sent change, and
 * the dishes sent take the place of all the dishes there were.
 */
export const menuVersionUpdateRequest = z
  .object({ summary, courses: coursesRequest })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type MenuVersionUpdateRequest = z.infer<typeof menuVersionUpdateRequest>;
export type MenuVersionUpdateInput = z.input<typeof menuVersionUpdateRequest>;
