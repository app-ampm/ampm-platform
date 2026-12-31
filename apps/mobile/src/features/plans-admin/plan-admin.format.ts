import {
  clientAmount,
  entitlementModule,
  entitlementModuleLabel,
  formatAmount,
  type EntitlementModule,
  type HotelDemoSetView,
  type PlanAdminView,
  type PlanModuleView,
  type PlanStatus,
} from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/** Every module a plan may grant, in the order the form offers them. */
export const PLAN_MODULES: readonly EntitlementModule[] = entitlementModule.options;

const STATUS: Record<PlanStatus, { label: string; tone: StatusTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  active: { label: "On sale", tone: "success" },
  retired: { label: "Not sold now", tone: "neutral" },
};

/** The plan's status as its mark reads it: a word, never a colour alone. */
export function planStatusChip(status: PlanStatus): { label: string; tone: StatusTone } {
  return STATUS[status];
}

/** The price a client is charged, in rupees. */
export function planPriceText(plan: Pick<PlanAdminView, "price">): string {
  return formatAmount(clientAmount(plan.price.minor, plan.price.currency));
}

/** How long the plan runs ("30 days"); null while nobody has said. */
export function planTermText(plan: Pick<PlanAdminView, "termDays">): string | null {
  if (plan.termDays === null) return null;
  return plan.termDays === 1 ? "1 day" : `${plan.termDays} days`;
}

/** The line under its name in the list: "₹50,000 for 30 days. 3 clients have it now". */
export function planLine(
  plan: Pick<PlanAdminView, "price" | "termDays" | "runningSubscriptions">,
): string {
  const term = planTermText(plan);
  const count = plan.runningSubscriptions;
  const holders =
    count === 0 ? "" : `. ${planClientsText(count)} ${count === 1 ? "has" : "have"} it now`;
  return `${planPriceText(plan)}${term ? ` for ${term}` : ""}${holders}`;
}

/** Who a new price is for, beside a plan that clients have now. */
export function newPriceText(count: number): string {
  return `${count === 1 ? "The 1 client who has it now keeps" : `The ${count} clients who have it now keep`} what they paid. Whoever renews pays the new price.`;
}

/** What happens at the end of it, in one line. */
export function planRenewText(plan: Pick<PlanAdminView, "billingType">): string {
  return plan.billingType === "recurring"
    ? "They pay again each time it ends"
    : "Clients choose to renew each time";
}

/** What a plan opens, one phrase ("Hotel discovery, Support (to read)"); "Nothing yet" when empty. */
export function planModulesText(modules: readonly PlanModuleView[]): string {
  if (modules.length === 0) return "Nothing yet";
  return modules
    .map(
      (item) =>
        `${entitlementModuleLabel(item.moduleKey)}${item.accessLevel === "read" ? " (to read)" : ""}`,
    )
    .join(", ");
}

/** How many clients are on the plan now ("2 clients"). */
export function planClientsText(count: number): string {
  if (count === 0) return "Nobody now";
  return count === 1 ? "1 client" : `${count} clients`;
}

/** What stopping the sale means for whoever is on the plan now. */
export function planHoldersText(count: number): string {
  if (count === 0) return "Nobody is on it now.";
  return count === 1
    ? "The 1 client on it keeps it until it ends."
    : `The ${count} clients on it keep it until it ends.`;
}

/** How many hotels a demo may hold ("Up to 3 places, with 1 hotel in each"). */
export function demoLimitsText(limits: HotelDemoSetView["limits"]): string {
  const places = limits.maxDestinations === 1 ? "1 place" : `${limits.maxDestinations} places`;
  const hotels =
    limits.maxHotelsPerDestination === 1 ? "1 hotel" : `${limits.maxHotelsPerDestination} hotels`;
  return `Up to ${places}, with ${hotels} in each`;
}
