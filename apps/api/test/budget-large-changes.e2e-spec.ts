import type { WeddingChange } from "@ampm/core";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, PM, SA } from "./budget-suite.js";
import { startChanges, type ChangesSuite } from "./changes-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

/**
 * When what a family agreed to pay changes enough that others must look again (AC-25.2, R18, D-327): what counts,
 * what it is measured against, and what only a Super Admin puts to a family.
 */
describe("Large changes of a budget (e2e)", () => {
  let changes: ChangesSuite;

  beforeAll(async () => {
    changes = await startChanges("E2E-BudgetMoves");
  });
  afterEach(async () => changes.limits({}));
  afterAll(async () => changes.close());

  /** A wedding whose family agreed to these amounts, line by line, in rupees. */
  async function agreed(name: string, ...amounts: readonly number[]) {
    const { budget, suite } = changes;
    const id = await suite.wedding(name);
    const kiara = await suite.approver(`${name}-k`.toLowerCase().replaceAll(" ", "-"), id);
    const lines = [];
    for (const [index, rupees] of amounts.entries()) {
      const line = await budget.add(id, {
        title: `Line ${index + 1}`,
        side: "vendor",
        estimate: inr(rupees * 100),
      });
      await budget.settle(id, line, kiara);
      lines.push(line);
    }
    return { id, kiara, lines };
  }
  /** Plans another amount for a line and has the family agree to it. */
  async function raise(id: string, lineId: string, rupees: number, who: Login) {
    const body = { estimate: inr(rupees * 100) };
    const res = await changes.budget.at(PM, "patch", id, `/lines/${lineId}`, body);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    await changes.budget.settle(id, { id: lineId }, who);
  }
  const kinds = (items: readonly WeddingChange[]) => items.map(({ what }) => what.kind);
  const lineOf = (lines: readonly { readonly id: string }[], index = 0): string => {
    const line = lines[index];
    if (!line) throw new Error("there is no such line");
    return line.id;
  };

  it("AC-25.2: flags a line that moves 6% where the limit is 5%, and not where it is 10%", async () => {
    await changes.limits({ linePercent: 5, totalPercent: 50 });
    const { id, kiara, lines } = await agreed("Threshold", 1_000, 1_000);
    const [first, second] = [lineOf(lines), lineOf(lines, 1)];
    await changes.contracts.write(id, { title: "Flowers", lineIds: [first] });
    // What a family agrees to for the first time is new, and no change.
    expect(await changes.changes(SA, id)).toEqual([]);
    await raise(id, first, 1_060, kiara);
    const [change] = await changes.changes(SA, id);
    expect(change).toMatchObject({
      what: {
        kind: "budget_line",
        line: { id: first },
        before: inr(100_000),
        after: inr(106_000),
      },
      changedBy: { id: kiara.userId },
      waiting: 2,
    });
    const look = await changes.look(id, change as WeddingChange, await changes.suite.userId(SA));
    expect(look.steps).toMatchObject([{ title: "Contract: Flowers" }]);
    expect(JSON.stringify(look)).not.toContain("1060");

    await changes.limits({ linePercent: 10, totalPercent: 50 });
    await raise(id, second, 1_060, kiara);
    expect(await changes.changes(SA, id)).toHaveLength(1);
  });

  it("counts several small changes of a line once they add up", async () => {
    await changes.limits({ totalPercent: 90 });
    const { id, kiara, lines } = await agreed("Creep", 1_000);
    await raise(id, lineOf(lines), 1_060, kiara);
    expect(await changes.changes(SA, id)).toEqual([]);
    await raise(id, lineOf(lines), 1_110, kiara);
    const [change] = await changes.changes(SA, id);
    expect(change?.what).toMatchObject({ before: inr(100_000), after: inr(111_000) });
    // The team has planned around it since, so the next is measured from there.
    await changes.move(PM, change?.reviews[0]?.taskId ?? "", "completed");
    await raise(id, lineOf(lines), 1_160, kiara);
    expect(await changes.changes(SA, id)).toEqual([]);
  });

  it("flags the whole budget when small changes of several lines come to its limit together", async () => {
    const { id, kiara, lines } = await agreed("Together", 1_000, 1_000);
    await raise(id, lineOf(lines), 1_060, kiara);
    expect(await changes.changes(SA, id)).toEqual([]);
    await raise(id, lineOf(lines, 1), 1_060, kiara);
    const [change] = await changes.changes(SA, id);
    expect(change?.what).toMatchObject({
      kind: "budget_total",
      before: inr(200_000),
      after: inr(212_000),
    });
  });

  it("flags what Finance corrects, and asks nothing once it is put right again", async () => {
    const { id, lines } = await agreed("Corrected", 1_000);
    const correct = (rupees: number) =>
      changes.budget.at(FA, "post", id, `/lines/${lineOf(lines)}/correction`, {
        approved: inr(rupees * 100),
        reason: "The family paid part of it directly",
      });
    expect((await correct(800)).status).toBe(200);
    expect(kinds(await changes.changes(SA, id))).toEqual(["budget_line"]);
    expect((await correct(1_000)).status).toBe(200);
    expect(await changes.changes(SA, id)).toEqual([]);
  });

  it("keeps money from whoever does not read the whole budget, and off their count", async () => {
    const { id, kiara, lines } = await agreed("Money", 1_000);
    await raise(id, lineOf(lines), 1_120, kiara);
    const count = async (subject: string) =>
      (await changes.suite.call(subject, "get", `${WEDDINGS}/${id}`)).body.data.changesToLookAt;
    expect(await changes.changes(PM, id)).toHaveLength(1);
    expect(await count(PM)).toBe(1);
    expect(await changes.changes(HT, id)).toEqual([]);
    expect(await count(HT)).toBe(0);
  });

  it("lets only a Super Admin ask a family for more than 15% of the whole budget", async () => {
    const { id, kiara, lines } = await agreed("Senior", 1_000, 1_000);
    const [first, second] = [lineOf(lines), lineOf(lines, 1)];
    const plan = (lineId: string, rupees: number) =>
      changes.budget.at(PM, "patch", id, `/lines/${lineId}`, { estimate: inr(rupees * 100) });
    await plan(first, 1_200);
    expect((await changes.budget.ask(id, [first])).status).toBe(200);
    // Split in two, it is still the same change of the whole.
    await plan(second, 1_200);
    const refused = await changes.budget.ask(id, [second]);
    expect(refused.status).toBe(403);
    expect(refused.body.error.message).toContain("20%");
    const asked = await changes.budget.at(SA, "post", id, "/approvals", { lineIds: [second] });
    expect(asked.status, JSON.stringify(asked.body)).toBe(200);
    expect(asked.body.data.limits).toEqual({ linePercent: 10, totalPercent: 5, seniorPercent: 15 });
    expect((await changes.budget.theirs(kiara, id)).lines).toHaveLength(2);
  });
});
