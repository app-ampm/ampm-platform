import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, PM, SA, startBudget, type BudgetSuite } from "./budget-suite.js";
import { auditsOf, NOBODY } from "./functions-suite.js";
import { WEDDINGS, YEAR } from "./weddings-suite.js";

const CATEGORIES = "/projects-admin/budget-categories";

/**
 * A wedding's budget as its team keeps it (module G, D-322): its lines, what they add up to (AC-07.2), who
 * works on which, and which the family sees. What the family approves is in budget-approvals.e2e-spec.ts.
 */
describe("A wedding's budget (e2e)", () => {
  let budget: BudgetSuite;

  beforeAll(async () => {
    budget = await startBudget("E2E-Budget");
  });
  afterAll(async () => budget.suite.close());

  const wedding = (name: string) => budget.suite.wedding(name);
  const change = (subject: string, projectId: string, id: string, body: object) =>
    budget.at(subject, "patch", projectId, `/lines/${id}`, body);
  const share = (projectId: string, lineIds: string[], clientVisible = true) =>
    budget.at(PM, "post", projectId, "/sharing", { lineIds, clientVisible });

  it("AC-07.2: adds up by category and by function, days in order and the whole wedding last", async () => {
    const id = await wedding("Adds");
    const later = await budget.event(id, "Pheras", `${YEAR}-11-22`);
    const sooner = await budget.event(id, "Sangeet", `${YEAR}-11-20`);
    const food = { categoryId: budget.category("food_and_drink"), title: "Dinner" };
    await budget.add(id, { title: "Coaches", estimate: inr(5_000), cost: inr(4_000) });
    await budget.add(id, { ...food, functionId: later, estimate: inr(70_000) });
    await budget.add(id, { ...food, functionId: sooner, estimate: inr(20_000) });
    await budget.add(id, { title: "Still to price", functionId: sooner, estimate: null });
    const { total, byCategory, byFunction, lines } = await budget.budget(PM, id);
    expect(total).toEqual({ planned: inr(95_000), approved: inr(0), lines: 4 });
    expect(byCategory.map(({ category, planned }) => [category.name, planned.minor])).toEqual([
      ["Food and drink", 90_000],
      ["Décor", 5_000],
    ]);
    expect(byFunction.map((sum) => [sum.function?.name ?? null, sum.planned.minor])).toEqual([
      ["Sangeet", 20_000],
      ["Pheras", 70_000],
      [null, 5_000],
    ]);
    expect(lines).toHaveLength(4);
  });

  it("starts a line as the team's own draft, and keeps every amount in the audit log", async () => {
    const id = await wedding("Drafts");
    const line = await budget.add(id, { cost: inr(80_050), internalNotes: "Ask for a discount" });
    expect(line).toMatchObject({ status: "draft", clientVisible: false, approved: null });
    expect(line).not.toHaveProperty("cost");
    expect(await budget.line(id, line.id)).toMatchObject({
      cost: inr(80_050),
      margin: inr(19_950),
      marginPercent: 20,
    });
    const changed = await change(PM, id, line.id, { estimate: inr(120_000), description: "" });
    expect(changed.body.data).toMatchObject({ estimate: inr(120_000), description: null });
    expect((await change(PM, id, line.id, { estimate: inr(120_000) })).status).toBe(200);
    const audited = await auditsOf(budget.suite, line.id);
    expect(audited.map(({ action }) => action)).toEqual(["create", "update"]);
    expect(audited[1]).toMatchObject({
      projectId: id,
      beforeJson: { estimateAmount: "1000.00" },
      afterJson: { estimateAmount: "1200.00" },
    });
  });

  it("refuses a category or a function that is not there to choose, on its own field", async () => {
    const id = await wedding("Faults");
    const elsewhere = await budget.event(await wedding("Elsewhere"), "Sangeet");
    const line = { categoryId: budget.category("decor"), title: "Flowers" };
    for (const [field, value] of [
      ["categoryId", NOBODY],
      ["functionId", elsewhere],
    ] as const) {
      const refused = await budget.at(PM, "post", id, "/lines", { ...line, [field]: value });
      expect(refused.status, field).toBe(400);
      expect(refused.body.error.details[0].path).toBe(field);
    }
    expect((await budget.budget(PM, id)).lines).toEqual([]);
  });

  it("§5.7: keeps the hotel team to hotel lines, which it may price and not hand to another side", async () => {
    const id = await wedding("Sides");
    const rooms = await budget.add(id, { title: "Rooms", side: "hotel", cost: inr(60_000) });
    const flowers = await budget.add(id, { side: "vendor" });
    const unsaid = await budget.add(id, { title: "Coaches" });
    const theirs = await budget.budget(HT, id);
    expect(theirs.lines.map(({ title }) => title)).toEqual(["Rooms"]);
    expect(theirs.total).toEqual({ planned: inr(100_000), approved: inr(0), lines: 1 });
    const priced = await budget.costs(HT, id);
    expect(priced.costs).toBeNull();
    expect(priced.lines).toMatchObject([{ cost: inr(60_000) }]);
    expect((await change(HT, id, rooms.id, { cost: inr(55_000) })).status).toBe(200);
    expect((await change(HT, id, rooms.id, { side: "vendor" })).status).toBe(403);
    for (const { id: other } of [flowers, unsaid]) {
      expect((await change(HT, id, other, { title: "Mine" })).status).toBe(404);
      expect((await budget.at(HT, "get", id, `/lines/${other}`)).status).toBe(404);
    }
  });

  it("gives the whole budget's costs to those who read all of it", async () => {
    const id = await wedding("Costs");
    await budget.add(id, { cost: inr(60_000) });
    for (const subject of [SA, FA, PM]) {
      const { costs } = await budget.costs(subject, id);
      // Nothing is approved yet, so nothing is earned yet either.
      expect(costs?.total, subject).toEqual({
        cost: inr(0),
        spent: inr(0),
        margin: inr(0),
        marginPercent: null,
        uncosted: 0,
      });
    }
  });

  it("shares lines together or not at all, and takes back one the family was never asked about", async () => {
    const id = await wedding("Shares");
    const kiara = await budget.suite.family("shares-k", id);
    const flowers = await budget.add(id, { internalNotes: "Cheap" });
    await budget.add(id, { title: "Kept" });
    expect((await share(id, [flowers.id, NOBODY])).status).toBe(404);
    expect((await budget.theirs(kiara, id)).lines).toEqual([]);
    expect((await share(id, [flowers.id])).status).toBe(200);
    const theirs = await budget.theirs(kiara, id);
    expect(theirs.lines.map(({ title }) => title)).toEqual(["Flowers"]);
    expect(theirs.total).toEqual({ planned: inr(100_000), approved: inr(0), lines: 1 });
    expect((await share(id, [flowers.id], false)).status).toBe(200);
    expect((await budget.theirs(kiara, id)).total.lines).toBe(0);
    const actions = (await auditsOf(budget.suite, flowers.id)).map(({ action }) => action);
    expect(actions).toEqual(["create", "share", "update"]);
  });

  it("lets only the Super Admin take a line off, and asks nothing of a held wedding's family", async () => {
    const id = await wedding("Removes");
    const { id: lineId } = await budget.add(id);
    for (const subject of [PM, FA]) {
      expect((await budget.at(subject, "delete", id, `/lines/${lineId}`)).status).toBe(403);
    }
    const hold = { reason: "The family asked for time" };
    await budget.suite.call(SA, "post", `${WEDDINGS}/${id}/hold`, hold);
    // The team may still prepare; the family's answers are paused (permission-matrix §7).
    expect((await change(PM, id, lineId, { title: "Later" })).status).toBe(200);
    expect((await budget.ask(id, [lineId])).body.error.message).toContain("on hold");
    const removed = await budget.at(SA, "delete", id, `/lines/${lineId}`);
    expect(removed.body.data.lines).toEqual([]);
    expect((await budget.at(PM, "get", id, `/lines/${lineId}`)).status).toBe(404);
  });

  it("has its categories kept by Finance, retired ones staying on the lines that have them", async () => {
    const id = await wedding("Categories");
    const { call, prisma } = budget.suite;
    expect((await call(PM, "post", CATEGORIES, { name: "E2E Fireworks" })).status).toBe(403);
    try {
      const made = await call(FA, "post", CATEGORIES, { name: "E2E Fireworks" });
      expect(made.body.data).toMatchObject({ key: "e2e_fireworks", isActive: true });
      const categoryId = made.body.data.id as string;
      expect((await call(FA, "post", CATEGORIES, { name: "E2E fireworks" })).status).toBe(409);
      const line = await budget.add(id, { categoryId });
      const retired = await call(FA, "patch", `${CATEGORIES}/${categoryId}`, { isActive: false });
      expect(retired.status).toBe(200);
      const again = { categoryId, title: "More" };
      expect((await budget.at(PM, "post", id, "/lines", again)).status).toBe(400);
      expect((await budget.line(id, line.id)).category.name).toBe("E2E Fireworks");
      const { items } = (await call(PM, "get", CATEGORIES)).body.data;
      expect(items.at(-1)).toMatchObject({ key: "e2e_fireworks", isActive: false });
    } finally {
      await prisma.budgetLine.deleteMany({ where: { projectId: id } });
      await prisma.budgetCategory.deleteMany({ where: { categoryKey: "e2e_fireworks" } });
    }
  });
});
