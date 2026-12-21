import {
  moneyFromRupees,
  planCreateRequest,
  planUpdateRequest,
  rupeesFromMinor,
  type BillingType,
  type PlanAdminView,
  type PlanCreateRequest,
  type PlanModuleView,
  type PlanType,
  type PlanUpdateRequest,
} from "@ampm/core";

/** The plan form as typed: numbers and the price stay text until they are sent. */
export interface PlanDraft {
  readonly planKey: string;
  readonly name: string;
  readonly planType: PlanType;
  readonly billingType: BillingType;
  readonly price: string;
  readonly termDays: string;
  readonly trialDays: string;
  readonly isDemo: boolean;
  readonly termsVersion: string;
  readonly modules: readonly PlanModuleView[];
}

export type PlanDraftErrors = Partial<
  Record<"planKey" | "name" | "price" | "termDays" | "trialDays", string>
>;

const BLANK: PlanDraft = {
  planKey: "",
  name: "",
  planType: "package",
  billingType: "one_time",
  price: "",
  termDays: "",
  trialDays: "",
  isDemo: false,
  termsVersion: "",
  modules: [],
};

/** The form's starting point: the plan as it stands, or a blank new plan. */
export function planDraftOf(plan: PlanAdminView | null): PlanDraft {
  if (!plan) return BLANK;
  return {
    planKey: plan.planKey,
    name: plan.name,
    planType: plan.planType,
    billingType: plan.billingType,
    price: rupeesFromMinor(plan.price.minor),
    termDays: plan.termDays === null ? "" : String(plan.termDays),
    trialDays: plan.trialDays === null ? "" : String(plan.trialDays),
    isDemo: plan.isDemo,
    termsVersion: plan.termsVersion ?? "",
    modules: plan.modules,
  };
}

/** A whole number of days, null when blank, undefined when it is not one. */
function daysOf(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  return /^\d+$/.test(trimmed) ? Number(trimmed) : undefined;
}

/** The fields an edit and a create share, as the API takes them. */
function fieldsOf(draft: PlanDraft) {
  return {
    name: draft.name.trim(),
    planType: draft.planType,
    billingType: draft.billingType,
    price: moneyFromRupees(draft.price),
    termDays: daysOf(draft.termDays),
    trialDays: daysOf(draft.trialDays),
    isDemo: draft.isDemo,
    termsVersion: draft.termsVersion.trim() === "" ? null : draft.termsVersion.trim(),
    modules: draft.modules,
  };
}

/** A new plan's request, or null while the form is not valid. */
export function toPlanCreate(draft: PlanDraft): PlanCreateRequest | null {
  const parsed = planCreateRequest.safeParse({ planKey: draft.planKey.trim(), ...fieldsOf(draft) });
  return parsed.success ? parsed.data : null;
}

/** An edit's request (every field but the key), or null while the form is not valid. */
export function toPlanUpdate(draft: PlanDraft): PlanUpdateRequest | null {
  const parsed = planUpdateRequest.safeParse(fieldsOf(draft));
  return parsed.success ? parsed.data : null;
}

/** What is wrong with the typed values, field by field, in plain words. */
export function planDraftErrors(draft: PlanDraft): PlanDraftErrors {
  const errors: { -readonly [K in keyof PlanDraftErrors]: string } = {};
  const key = draft.planKey.trim();
  if (key !== "" && !/^[a-z][a-z0-9_]{1,63}$/.test(key)) {
    errors.planKey = "Use small letters, numbers and _ only, and start with a letter";
  }
  if (draft.price.trim() !== "" && moneyFromRupees(draft.price) === null) {
    errors.price = "Write the amount in rupees, like 75000";
  }
  const term = daysOf(draft.termDays);
  if (term === undefined || term === 0) errors.termDays = "Write a whole number, 1 or more";
  const trial = daysOf(draft.trialDays);
  if (trial === undefined || trial === 0) errors.trialDays = "Write a whole number, 1 or more";
  return errors;
}

/** Open one part at an access level, or close it (`null`), keeping the rest. */
export function withModule(
  modules: readonly PlanModuleView[],
  moduleKey: PlanModuleView["moduleKey"],
  accessLevel: PlanModuleView["accessLevel"] | null,
): PlanModuleView[] {
  const rest = modules.filter((item) => item.moduleKey !== moduleKey);
  return accessLevel === null ? rest : [...rest, { moduleKey, accessLevel }];
}
