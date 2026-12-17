import type { PlanAdminView, PlanCreateRequest, PlanUpdateRequest } from "@ampm/core";

import { toClientMoney } from "../../../common/money.js";
import { Prisma } from "../../../generated/prisma/client.js";
import type { PlanAdminRow, PlanFieldsData } from "./plan-admin.repository.js";
import { toPlanModuleView } from "./plans.view.js";

/** A plan as TW-92 shows it: every field, the price as client money (what a client is charged). */
export function toPlanAdminView(row: PlanAdminRow): PlanAdminView {
  return {
    id: row.id,
    planKey: row.planKey,
    name: row.name,
    planType: row.planType,
    billingType: row.billingType,
    price: toClientMoney(row.priceAmount),
    termDays: row.termDays,
    trialDays: row.trialDays,
    isDemo: row.isDemo,
    status: row.status,
    termsVersion: row.termsVersion,
    modules: row.modules.map(toPlanModuleView),
    runningSubscriptions: row.runningSubscriptions,
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** Paise on the wire → the rupee column (exact: two decimal places, no float dust). */
const rupees = (minor: number): Prisma.Decimal => new Prisma.Decimal(minor).dividedBy(100);

/** The columns an edit writes: only the fields it sends (its modules are written apart). */
export function planFieldsOf(request: PlanUpdateRequest): PlanFieldsData {
  const { modules: _modules, price, ...fields } = request;
  return price === undefined ? fields : { ...fields, priceAmount: rupees(price.minor) };
}

/** Every column of a new plan. */
export function newPlanFields(request: PlanCreateRequest) {
  const { modules: _modules, price, ...fields } = request;
  return { ...fields, priceAmount: rupees(price.minor) };
}
