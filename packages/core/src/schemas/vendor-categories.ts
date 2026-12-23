import { z } from "zod";

import { keyFromName } from "../reference-key";
import { storableText, uuid } from "./common";

/*
 * What a vendor does for a wedding (module H, D-328): Décor, Photography, Catering and the rest. The Vendor
 * Coordinator and the Super Admin add, rename, order and retire them, and the whole team reads them. A key never
 * changes, so a rename shows on every vendor of that category, and a retired one stays on the vendors that have it
 * while no other can take it.
 */

const categoryName = storableText().min(2).max(80);
const sortOrder = z.number().int().min(0).max(10_000);

/**
 * The stable key a new category is filed under, from its name.
 *
 * @example
 * vendorCategoryKeyFor("Sound and light"); // "sound_and_light"
 */
export const vendorCategoryKeyFor = (name: string): string => keyFromName(name, "category");

/** One category, as the team's list shows it, retired ones included. */
export const vendorCategoryView = z
  .object({
    id: uuid,
    key: z.string(),
    name: z.string(),
    sortOrder: z.number().int(),
    isActive: z.boolean(),
  })
  .strict();
export type VendorCategoryView = z.infer<typeof vendorCategoryView>;

/** Every category, in the order the list and the vendor form use. */
export const vendorCategoryList = z.object({ items: z.array(vendorCategoryView) }).strict();
export type VendorCategoryList = z.infer<typeof vendorCategoryList>;

/** Add a category: its key comes from its name, and it goes last. */
export const vendorCategoryCreateRequest = z
  .object({ name: categoryName })
  .strict()
  .refine(({ name }) => vendorCategoryKeyFor(name).length >= 2, {
    message: "Use at least two letters or digits",
    path: ["name"],
  });
export type VendorCategoryCreateRequest = z.infer<typeof vendorCategoryCreateRequest>;

/** Rename a category, move it in the order, retire it or bring it back. Only the fields sent change. */
export const vendorCategoryUpdateRequest = z
  .object({ name: categoryName, sortOrder, isActive: z.boolean() })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type VendorCategoryUpdateRequest = z.infer<typeof vendorCategoryUpdateRequest>;
