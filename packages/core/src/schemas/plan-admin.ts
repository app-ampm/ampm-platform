import { z } from "zod";

import { isoDateTime, uuid } from "./common.js";
import { billingType, planModuleView, planType, type PlanModuleView } from "./plans.js";

/*
 * Plan administration (TW-92, D-219): the Super Admin lists, creates, edits, publishes and retires
 * the plans clients buy (permission-matrix §5.2 "Plans and plan modules": SA CRUD, SM and FA read).
 * A plan is a draft until published; only an active plan is sold and shown publicly; a retired plan is
 * no longer sold but stays on the subscriptions that hold it. Prices cross the wire as paise.
 */

export const planStatus = z.enum(["draft", "active", "retired"]);
export type PlanStatus = z.infer<typeof planStatus>;

const planKey = z
  .string()
  .trim()
  .min(2)
  .max(64)
  .regex(
    /^[a-z][a-z0-9_]*$/,
    "Use lowercase letters, digits and underscores, starting with a letter",
  );

/** The plan's price in paise, as client money: what a client is charged (never an internal amount). */
const planPrice = z.object({
  minor: z.number().int().min(0).max(10_000_000_000),
  currency: z.literal("INR"),
});

const modules = z
  .array(planModuleView)
  .max(20)
  .refine((items) => new Set(items.map((item) => item.moduleKey)).size === items.length, {
    message: "Each module once",
  });

/** A plan as staff see it on TW-92: every field, and how many running subscriptions hold it. */
export const planAdminView = z
  .object({
    id: uuid,
    planKey: z.string(),
    name: z.string(),
    planType,
    billingType,
    price: planPrice,
    termDays: z.number().int().nullable(),
    trialDays: z.number().int().nullable(),
    isDemo: z.boolean(),
    status: planStatus,
    termsVersion: z.string().nullable(),
    modules: z.array(planModuleView),
    /** Subscriptions on the plan that still run (trial, active, ending soon or paused). */
    runningSubscriptions: z.number().int().min(0),
    updatedAt: isoDateTime,
  })
  .strict();
export type PlanAdminView = z.infer<typeof planAdminView>;

export const planAdminList = z.object({ items: z.array(planAdminView) });
export type PlanAdminList = z.infer<typeof planAdminList>;

const planFields = {
  name: z.string().trim().min(2).max(255),
  planType,
  billingType,
  price: planPrice,
  termDays: z.number().int().min(1).max(3650).nullable(),
  trialDays: z.number().int().min(1).max(365).nullable(),
  isDemo: z.boolean(),
  termsVersion: z.string().trim().min(1).max(255).nullable(),
  modules,
};

/** A new plan (TW-92), always a draft until it is published. Its key is fixed once created. */
export const planCreateRequest = z.object({ planKey, ...planFields }).strict();
export type PlanCreateRequest = z.infer<typeof planCreateRequest>;

/** An edit to a plan: any field but its key, only the fields sent. */
export const planUpdateRequest = z.object(planFields).partial().strict();
export type PlanUpdateRequest = z.infer<typeof planUpdateRequest>;

/** What publishing needs (field-matrix `plans`): the facts a client must see before paying. */
export interface PlanPublishFacts {
  readonly billingType: z.infer<typeof billingType>;
  readonly termDays: number | null;
  readonly termsVersion: string | null;
  readonly modules: readonly PlanModuleView[];
}

/**
 * Why a plan cannot be published yet, in plain words; empty when it can. A one-time plan needs its
 * term, every plan its terms version and at least one module (field-matrix `plans` "Before status
 * active"). The API refuses a publish with these, and TW-92 lists them beside the button.
 *
 *   planPublishGaps({ billingType: "one_time", termDays: null, termsVersion: "v1", modules })
 *   // ["Set how many days the plan runs"]
 */
export function planPublishGaps(plan: PlanPublishFacts): string[] {
  const gaps: string[] = [];
  if (plan.billingType === "one_time" && plan.termDays === null) {
    gaps.push("Set how many days the plan runs");
  }
  if (plan.termsVersion === null) gaps.push("Name the terms version clients accept");
  if (plan.modules.length === 0) gaps.push("Include at least one module");
  return gaps;
}
