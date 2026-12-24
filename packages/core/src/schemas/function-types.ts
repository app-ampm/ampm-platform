import { z } from "zod";

import { keyFromName } from "../reference-key";
import { storableText, uuid } from "./common";

/*
 * The kinds of function a wedding may have (module F, TW-93): Mehendi, Haldi, Sangeet and the rest. A Super
 * Admin adds, renames, orders and retires them. A key never changes, so a rename shows on every function of
 * that kind, and a retired kind stays on the functions that have it while no new one can take it.
 */

const typeName = storableText().min(2).max(80);
const sortOrder = z.number().int().min(0).max(10_000);

/**
 * The stable key a new kind of function is filed under, from its name.
 *
 * @example
 * functionTypeKeyFor("After party"); // "after_party"
 */
export const functionTypeKeyFor = (name: string): string => keyFromName(name, "function");

/** One kind of function, as the Super Admin's list shows it, retired ones included. */
export const functionTypeView = z.object({
  id: uuid,
  key: z.string(),
  name: z.string(),
  sortOrder: z.number().int(),
  isActive: z.boolean(),
});
export type FunctionTypeView = z.infer<typeof functionTypeView>;

/** Every kind, in the order the list and the function form use. */
export const functionTypeList = z.object({ items: z.array(functionTypeView) });
export type FunctionTypeList = z.infer<typeof functionTypeList>;

/** Add a kind: its key comes from its name, and it goes last. */
export const functionTypeCreateRequest = z
  .object({ name: typeName })
  .strict()
  .refine(({ name }) => functionTypeKeyFor(name).length >= 2, {
    message: "Use at least two letters or digits",
    path: ["name"],
  });
export type FunctionTypeCreateRequest = z.infer<typeof functionTypeCreateRequest>;

/** Rename a kind, move it in the order, retire it or bring it back. Only the fields sent change. */
export const functionTypeUpdateRequest = z
  .object({ name: typeName, sortOrder, isActive: z.boolean() })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type FunctionTypeUpdateRequest = z.infer<typeof functionTypeUpdateRequest>;
