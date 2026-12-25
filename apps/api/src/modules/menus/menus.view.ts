import type {
  FunctionHeadcount,
  Money,
  MenuCook,
  MenuDetail,
  MenuListItem,
  MenuNumbers,
} from "@ampm/core";
import { currentVersionOf, reachesLine, type BudgetReach, type MenuExtras } from "@ampm/policy";

import { toClientMoney } from "../../common/money.js";
import { isoDay } from "../../db/stored-times.js";
import { toTeamVersion } from "../shown-versions/team-version.view.js";
import { toCourses } from "./menu-dishes.js";
import type { ListedMenuRow, MenuRow } from "./menus.repository.js";

/*
 * A wedding's menus as the team reads them (TW-35, D-378). Nothing here is sent to a client but the function a menu is
 * for: what a plate costs and how many eat what are the team's alone. What a family reads is `client-menus.view.ts`.
 */

/** What a reader reads beside the dishes, and the numbers of each function that goes ahead. */
export interface Beside {
  readonly extras: MenuExtras;
  readonly budget: BudgetReach;
  readonly numbers: ReadonlyMap<string, FunctionHeadcount>;
}

/** What both the list and the menu's own page read. */
type MenuBase = Omit<ListedMenuRow, "versions">;

function toNumbers(headcount: FunctionHeadcount | undefined): MenuNumbers | null {
  if (!headcount) return null;
  const { invited, coming, maybe, noReply, diets, children, infants } = headcount;
  return { invited, coming, maybe, noReply, diets, children, infants };
}

function toCook({ caterer }: MenuBase, { vendor }: MenuExtras): MenuCook {
  if (!caterer) return { by: "hotel" };
  return { by: "vendor", vendor: vendor ? { id: caterer.id, name: caterer.vendor.name } : null };
}

/** A line taken off the budget is named no more. */
function toPrice({ platePrice, budgetLine }: MenuBase, budget: BudgetReach) {
  const plate: Money | null = platePrice && toClientMoney(platePrice);
  const isTheirs =
    budgetLine !== null && budgetLine.deletedAt === null && reachesLine(budget, budgetLine.side);
  return { plate, line: isTheirs ? { id: budgetLine.id, title: budgetLine.title } : null };
}

/** Whether a menu's function was called off or taken off the wedding. */
export const isFunctionOff = ({ weddingFunction: fn }: Pick<MenuBase, "weddingFunction">) =>
  fn.deletedAt !== null || fn.status === "cancelled";

/** The function a menu is for, as the team and the family alike read it. */
export const functionOf = (row: Pick<MenuBase, "weddingFunction">) => ({
  id: row.weddingFunction.id,
  name: row.weddingFunction.name,
  typeKey: row.weddingFunction.functionType.typeKey,
  date: isoDay(row.weddingFunction.functionDate),
  isOff: isFunctionOff(row),
});

const menuFields = (row: MenuBase, { extras, budget, numbers }: Beside) => ({
  id: row.id,
  title: row.title,
  function: functionOf(row),
  serviceStyle: row.serviceStyle,
  cook: toCook(row, extras),
  price: extras.price ? toPrice(row, budget) : null,
  numbers: extras.numbers ? toNumbers(numbers.get(row.functionId)) : null,
  status: row.status,
  isShownToFamily: row.clientVisible,
  updatedAt: row.updatedAt.toISOString(),
});

export function toMenuItem(row: ListedMenuRow, beside: Beside): MenuListItem {
  const version = currentVersionOf(row.versions);
  const current = version && { ...toTeamVersion(version), dishCount: version._count.dishes };
  return { ...menuFields(row, beside), current };
}

/** A menu with every version of it and their dishes. */
export function toMenu(row: MenuRow, beside: Beside): MenuDetail {
  const versions = row.versions.map((version) => ({
    ...toTeamVersion(version),
    courses: toCourses(version),
    updatedAt: version.updatedAt.toISOString(),
  }));
  return { ...menuFields(row, beside), versions };
}

/** A menu as the audit log keeps it, and as a request would send it. */
export const asSent = (row: MenuRow) => ({
  title: row.title,
  functionId: row.functionId,
  serviceStyle: row.serviceStyle,
  catererId: row.catererAssignmentId,
  platePrice: row.platePrice && toClientMoney(row.platePrice),
  budgetLineId: row.budgetLineId,
});
