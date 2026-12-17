import {
  billingTypeLabel,
  clientAmount,
  entitlementModule,
  entitlementModuleLabel,
  formatAmount,
  type EntitlementModule,
  type PlanAdminView,
  type PlanModuleView,
  type PlanStatus,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/** Every module a plan may grant, in the order the form offers them. */
export const PLAN_MODULES: readonly EntitlementModule[] = entitlementModule.options;

const STATUS: Record<PlanStatus, { label: string; tone: StatusTone }> = {
  draft: { label: "Draft", tone: "info" },
  active: { label: "On sale", tone: "success" },
  retired: { label: "Retired", tone: "neutral" },
};

/** The plan's status as its chip reads it: a word, never a colour alone. */
export function planStatusChip(status: PlanStatus): { label: string; tone: StatusTone } {
  return STATUS[status];
}

/** The price a client is charged ("₹75,000"). */
export function planPriceText(plan: Pick<PlanAdminView, "price">): string {
  return formatAmount(clientAmount(plan.price.minor, plan.price.currency));
}

/** How long the plan runs and how it is billed ("One-time · 365 days"). */
export function planTermText(plan: Pick<PlanAdminView, "billingType" | "termDays">): string {
  const term = plan.termDays === null ? "no term set" : `${plan.termDays} days`;
  return `${billingTypeLabel(plan.billingType)} · ${term}`;
}

/** The modules a plan grants, one phrase ("Hotel discovery, Support (read only)"); "None" when empty. */
export function planModulesText(modules: readonly PlanModuleView[]): string {
  if (modules.length === 0) return "None";
  return modules
    .map(
      (item) =>
        `${entitlementModuleLabel(item.moduleKey)}${item.accessLevel === "read" ? " (read only)" : ""}`,
    )
    .join(", ");
}

/** How many clients hold the plan now ("2 running subscriptions"). */
export function planHoldersText(count: number): string {
  if (count === 0) return "No running subscriptions";
  return count === 1 ? "1 running subscription" : `${count} running subscriptions`;
}

/** The row as a screen reader announces it. */
export function planRowSummary(plan: PlanAdminView): string {
  const status = planStatusChip(plan.status).label;
  return `${plan.name}, ${status}, ${planPriceText(plan)}, ${planTermText(plan)}`;
}
