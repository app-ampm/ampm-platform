import type {
  BudgetLineFinanceView,
  BudgetLineInternalView,
  ClientBudget,
  WeddingBudget,
  WeddingBudgetFinance,
} from "@ampm/core";
import { expect } from "vitest";

import { PM, SA, startApprovals, type ApprovalsSuite } from "./approvals-suite.js";
import { DAY } from "./functions-suite.js";
import { WEDDINGS, type Login, type WeddingsSuite } from "./weddings-suite.js";

export { PM, SA };
export const FA = "local:fa";
export const HT = "local:ht";

export const inr = (minor: number) => ({ minor, currency: "INR" });

type Call = WeddingsSuite["call"];
type Method = Parameters<Call>[1];

/** The approvals suite with a budget on its weddings. */
export interface BudgetSuite {
  readonly suite: ApprovalsSuite;
  /** A category planted by the migration, by its key. */
  category(key: string): string;
  /** One request to a wedding's budget, `path` being what follows `/budget`. */
  at(
    subject: string,
    method: Method,
    projectId: string,
    path?: string,
    body?: object,
  ): ReturnType<Call>;
  /** Adds a line as the wedding's Project Manager: décor, planned at a thousand rupees, unless told otherwise. */
  add(projectId: string, extra?: object): Promise<BudgetLineInternalView>;
  /** A function on the wedding's middle day, or another. */
  event(projectId: string, name: string, functionDate?: string): Promise<string>;
  budget(subject: string, projectId: string): Promise<WeddingBudget>;
  costs(subject: string, projectId: string): Promise<WeddingBudgetFinance>;
  /** The budget as the family reads it. */
  theirs(who: Login, projectId: string): Promise<ClientBudget>;
  line(projectId: string, id: string): Promise<BudgetLineFinanceView>;
  /** Asks the family about lines, as the Project Manager. */
  ask(projectId: string, lineIds: readonly string[], extra?: object): ReturnType<Call>;
  /** Asks about one line and gives the family's answer. */
  settle(
    projectId: string,
    line: { readonly id: string },
    who: Login,
    decision?: string,
  ): Promise<void>;
}

/**
 * Starts the approvals suite (`startApprovals`) with what the budget suites share.
 *
 * @example
 * let budget: BudgetSuite;
 * beforeAll(async () => (budget = await startBudget("E2E-Budget")));
 */
export async function startBudget(tag: string): Promise<BudgetSuite> {
  const suite = await startApprovals(tag);
  const { call, prisma } = suite;
  const categories = await prisma.budgetCategory.findMany({
    select: { id: true, categoryKey: true },
  });
  const ids = new Map(categories.map(({ id, categoryKey }) => [categoryKey, id]));
  const category = (key: string) => {
    const id = ids.get(key);
    if (!id) throw new Error(`${key} is not a category`);
    return id;
  };
  const at: BudgetSuite["at"] = (subject, method, projectId, path = "", body) =>
    call(subject, method, `${WEDDINGS}/${projectId}/budget${path}`, body);
  const ok = async (sent: ReturnType<Call>) => {
    const res = await sent;
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  const line: BudgetSuite["line"] = (projectId, id) =>
    ok(at(SA, "get", projectId, `/lines/${id}/costs`));
  const ask: BudgetSuite["ask"] = (projectId, lineIds, extra) =>
    at(PM, "post", projectId, "/approvals", { lineIds, ...extra });

  return {
    suite,
    category,
    at,
    add: (projectId, extra) => {
      const usual = { categoryId: category("decor"), title: "Flowers", estimate: inr(100_000) };
      return ok(at(PM, "post", projectId, "/lines", { ...usual, ...extra }));
    },
    event: async (projectId, name, functionDate = DAY) => {
      const type = await prisma.functionType.findUniqueOrThrow({ where: { typeKey: "sangeet" } });
      const body = { functionTypeId: type.id, name, functionDate };
      return (await ok(call(PM, "post", `${WEDDINGS}/${projectId}/functions`, body))).id;
    },
    budget: (subject, projectId) => ok(at(subject, "get", projectId)),
    costs: (subject, projectId) => ok(at(subject, "get", projectId, "/costs")),
    theirs: ({ subject }, projectId) =>
      ok(call(subject, "get", `/projects/weddings/${projectId}/budget`)),
    line,
    ask,
    settle: async (projectId, { id }, who, decision = "approved") => {
      await ok(ask(projectId, [id]));
      const approvalId = (await line(projectId, id)).asked?.approvalId;
      if (!approvalId) throw new Error("the family was not asked");
      await ok(suite.answer(who, approvalId, { decision, comment: "As we said on the call" }));
    },
  };
}
