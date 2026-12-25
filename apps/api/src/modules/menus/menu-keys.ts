import type { LateWords } from "../approvals/approval-days.js";

/** A wedding's menus, with their versions and dishes (permission-matrix §5.12). */
export const MENUS = "menus.menus_versions_items";

/** How many come, and the numbers the hotel was given (permission-matrix §5.12). */
export const HEADCOUNTS = "menus.headcounts";

/** A version, as the approvals name it. */
export const VERSION = "menu_version";

/** What is said of a day to answer by that comes after the menu's function. */
export const LATE: LateWords = {
  ended: "Its function has been held already",
  after: "Its function is before that day. Choose an earlier one",
};
