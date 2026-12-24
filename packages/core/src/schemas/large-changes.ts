import { z } from "zod";

/** What of a wedding changed, when the change is one that everyone it touches looks at again. */
export const weddingChangeKind = z.enum([
  "wedding_dates",
  "main_hotel",
  "function_date",
  "function_venue",
  "budget_line",
  "budget_total",
  "client_request",
]);
export type WeddingChangeKind = z.infer<typeof weddingChangeKind>;

const percent = z.number().int().min(1).max(100);

/** How far a money change goes before it is a large one, and before only a Super Admin may decide it. */
export const changeLimits = z.object({
  /** On one line of the budget, of what its family agreed to. */
  linePercent: percent.default(10),
  /** On the whole budget, of everything the family agreed to. */
  totalPercent: percent.default(5),
  /** Above this much of the whole budget, a Super Admin puts it to the family or says yes to it. */
  seniorPercent: percent.default(15),
});
export type ChangeLimits = z.infer<typeof changeLimits>;

/**
 * Which changes of a wedding everyone they touch looks at again (`weddings.large_changes`, A-25, R18, D-327):
 * any new date or place, and money beyond these limits. AMPM has still to confirm the figures (Q25).
 *
 * @example
 * largeChangesPolicy.parse({}).linePercent; // 10
 */
export const largeChangesPolicy = changeLimits.extend({
  /** How many days each person has to look again. */
  reviewDays: z.number().int().min(0).max(30).default(3),
});
export type LargeChangesPolicy = z.infer<typeof largeChangesPolicy>;
