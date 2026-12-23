import type { CostEntryList } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, PM, SA, startBudget, type BudgetSuite } from "./budget-suite.js";
import { TODAY } from "./contracts-suite.js";

/** What AMPM spent on a line of a wedding's budget (TW-37, D-324), one cost at a time. */
describe("What was spent on a line of the budget (e2e)", () => {
  let budget: BudgetSuite;
  let id: string;

  beforeAll(async () => {
    budget = await startBudget("E2E-Costs");
    id = await budget.suite.wedding("Kapoor");
  });
  afterAll(async () => budget.suite.close());

  const entry = (minor: number, extra?: object) => ({
    description: "A deposit",
    amount: inr(minor),
    incurredAt: "2026-12-01",
    ...extra,
  });
  const at = (
    subject: string,
    method: "get" | "post" | "patch" | "delete",
    lineId: string,
    path = "",
    body?: object,
  ) => budget.at(subject, method, id, `/lines/${lineId}/cost-entries${path}`, body);
  const add = async (lineId: string, body: object, who = PM): Promise<CostEntryList> => {
    const res = await at(who, "post", lineId, "", body);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data;
  };

  it("adds up what was written down, the newest day first, with who wrote it", async () => {
    const line = await budget.add(id, { side: "vendor", cost: inr(80_000) });
    expect((await budget.line(id, line.id)).spent).toEqual(inr(0));
    await add(line.id, entry(30_000));
    const list = await add(line.id, entry(25_050, { description: "Rest", incurredAt: TODAY }), SA);
    expect(list.total).toEqual(inr(55_050));
    expect(list.items).toMatchObject([
      { description: "Rest", amount: inr(25_050), incurredAt: TODAY },
      { description: "A deposit", amount: inr(30_000), incurredAt: "2026-12-01" },
    ]);
    expect(list.items.every(({ by }) => by !== null)).toBe(true);
    // The estimate stays the estimate: what was spent stands beside it.
    expect(await budget.line(id, line.id)).toMatchObject({
      spent: inr(55_050),
      cost: inr(80_000),
      margin: inr(20_000),
    });
    expect((await budget.costs(SA, id)).costs?.total.spent).toEqual(inr(55_050));
  });

  it("is put right, or taken off, by Finance and the Super Admin alone", async () => {
    const line = await budget.add(id, { side: "hotel" });
    const [first] = (await add(line.id, entry(500), HT)).items;
    const path = `/${first?.id}`;
    // The hotel team reads costs on its own lines alone, so a refusal tells it nothing of the others.
    for (const [who, status] of [
      [HT, 404],
      [PM, 403],
    ] as const) {
      expect((await at(who, "patch", line.id, path, { amount: inr(1) })).status, who).toBe(status);
      expect((await at(who, "delete", line.id, path)).status, who).toBe(status);
    }
    const right = await at(FA, "patch", line.id, path, { amount: inr(450) });
    expect(right.body.data).toMatchObject({ total: inr(450), items: [{ amount: inr(450) }] });
    expect((await at(FA, "delete", line.id, path)).body.data).toEqual({ items: [], total: inr(0) });
    expect((await at(FA, "delete", line.id, path)).status).toBe(404);
    const rows = await budget.suite.prisma.auditEvent.findMany({
      where: { entityType: "cost_entry", entityId: first?.id ?? "" },
      orderBy: { id: "asc" },
      select: { action: true, projectId: true },
    });
    expect(rows).toEqual(
      ["create", "update", "delete"].map((action) => ({ action, projectId: id })),
    );
  });

  it("belongs to its line, has come, and is above zero", async () => {
    const [line, other] = [await budget.add(id), await budget.add(id)];
    const [first] = (await add(line.id, entry(500))).items;
    const change = { amount: inr(1) };
    expect((await at(SA, "patch", other.id, `/${first?.id}`, change)).status).toBe(404);
    const tomorrow = new Date(Date.parse(TODAY) + 86_400_000).toISOString().slice(0, 10);
    for (const wrong of [entry(500, { incurredAt: tomorrow }), entry(0)]) {
      expect((await at(PM, "post", line.id, "", wrong)).status).toBe(400);
    }
  });

  it("is written on no closed wedding, and read there still", async () => {
    const line = await budget.add(id);
    await add(line.id, entry(500));
    const where = { id };
    const data = { status: "closed", closedAt: new Date() } as const;
    await budget.suite.prisma.weddingProject.update({ where, data });
    expect((await at(SA, "post", line.id, "", entry(500))).status).toBe(409);
    expect((await at(SA, "get", line.id)).body.data.total).toEqual(inr(500));
  });
});
