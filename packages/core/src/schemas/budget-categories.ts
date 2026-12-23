import { z } from "zod";

import { keyFromName } from "../reference-key";
import { storableText, uuid } from "./common";

/*
 * What a wedding's budget is sorted by (module G, TW-36): Venue and rooms, Décor, Photography and the rest.
 * Finance and the Super Admin add, rename, order and retire them. A key never changes, so a rename shows on
 * every line of that category, and a retired one stays on the lines that have it while no new one can take it.
 */

const categoryName = storableText().min(2).max(80);
const sortOrder = z.number().int().min(0).max(10_000);

/**
 * The stable key a new category is filed under, from its name.
 *
 * @example
 * budgetCategoryKeyFor("Food and drink"); // "food_and_drink"
 */
export const budgetCategoryKeyFor = (name: string): string => keyFromName(name, "category");

/** One category, as the team's list shows it, retired ones included. */
export const budgetCategoryView = z.object({
  id: uuid,
  key: z.string(),
  name: z.string(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
});
export type BudgetCategoryView = z.infer<typeof budgetCategoryView>;

/** Every category, in the order the list, the line form and the budget itself use. */
export const budgetCategoryList = z.object({ items: z.array(budgetCategoryView) });
export type BudgetCategoryList = z.infer<typeof budgetCategoryList>;

/** Add a category: its key comes from its name, and it goes last. */
export const budgetCategoryCreateRequest = z
  .object({ name: categoryName })
  .strict()
  .refine(({ name }) => budgetCategoryKeyFor(name).length >= 2, {
    message: "Use at least two letters or digits",
    path: ["name"],
  });
export type BudgetCategoryCreateRequest = z.infer<typeof budgetCategoryCreateRequest>;

/** Rename a category, move it in the order, retire it or bring it back. Only the fields sent change. */
export const budgetCategoryUpdateRequest = z
  .object({ name: categoryName, sortOrder, isActive: z.boolean() })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type BudgetCategoryUpdateRequest = z.infer<typeof budgetCategoryUpdateRequest>;
