import { z } from "zod";

/**
 * Which amounts of its budget a wedding's family sees (`budget.family_view`, R7, D-326): what it approved always,
 * and what AMPM plans unless this turns that off. What AMPM spends is not among the choices, because no cost of
 * AMPM's ever reaches a family (A-4, AC-36.1).
 *
 * @example
 * familyBudgetPolicy.parse({}).showsPlanned; // true
 */
export const familyBudgetPolicy = z.object({ showsPlanned: z.boolean().default(true) });
export type FamilyBudgetPolicy = z.infer<typeof familyBudgetPolicy>;
