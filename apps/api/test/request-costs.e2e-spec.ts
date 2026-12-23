import type { ClientRequestDetail, StaffClientRequestDetail } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { HT, inr, PM, SA } from "./budget-suite.js";
import { startChanges, type ChangesSuite } from "./changes-suite.js";
import { auditsOf } from "./functions-suite.js";
import type { Login } from "./weddings-suite.js";

/**
 * What a change a family asks for would cost them, and what saying yes to it does (AC-29.2, D-327): the cost is
 * the team's, a large one has everyone it touches look again, and only a Super Admin says yes to a very large one.
 */
describe("The cost of what a family asks for (e2e)", () => {
  let changes: ChangesSuite;
  let priya: Login;

  beforeAll(async () => {
    changes = await startChanges("E2E-Costs");
    priya = await changes.suite.staff("priya", "creative");
  });
  afterAll(async () => changes.close());

  /** A wedding whose family agreed to a line of so many rupees beside another of ten thousand. */
  async function start(name: string, rupees = 1_000) {
    const { budget, suite } = changes;
    const id = await suite.wedding(name);
    const kiara = await suite.approver(`${name}-k`.toLowerCase(), id);
    const add = (title: string, amount: number) =>
      budget.add(id, { title, side: "vendor", estimate: inr(amount * 100) });
    const [line, other] = [await add("Food", rupees), await add("Décor", 10_000)];
    for (const each of [line, other]) await budget.settle(id, each, kiara);
    return { id, kiara, line };
  }
  /** A change the family asks for, taken by the Project Manager. */
  async function asked(who: Login, projectId: string, extra: object = {}): Promise<string> {
    const body = { projectId, requestType: "change_request", description: "Twenty more guests" };
    const sent = await changes.suite.call(who.subject, "post", "/client-requests", {
      ...body,
      ...extra,
    });
    expect(sent.status, JSON.stringify(sent.body)).toBe(201);
    const { id } = sent.body.data as ClientRequestDetail;
    expect((await team(PM, "post", id, "/take")).status).toBe(200);
    return id;
  }
  const team = (
    subject: string,
    method: "get" | "post" | "put" | "patch",
    id: string,
    path = "",
    body?: object,
  ) => changes.suite.call(subject, method, `/client-requests-admin/requests/${id}${path}`, body);
  const cost = (id: string, lineId: string, rupees: number, subject = PM) =>
    team(subject, "put", id, "/cost", { cost: { lineId, amount: inr(rupees * 100) } });
  const say = (id: string, status: string, subject = PM) =>
    team(subject, "post", id, "/status", { status, message: "Yes, we can do that" });
  const read = async (id: string, subject = PM): Promise<StaffClientRequestDetail> =>
    (await team(subject, "get", id)).body.data;

  it("AC-29.2: has whoever looks after what a large change touches look again once it is accepted", async () => {
    const { id, kiara, line } = await start("Accepted");
    await changes.contracts.write(id, { title: "The caterer", lineIds: [line.id] });
    const { id: milestone } = await changes.payments.add(id, { name: "Second payment" });
    expect(milestone).toBeTruthy();
    const requestId = await asked(kiara, id);
    const costed = await cost(requestId, line.id, 700);
    expect(costed.status, JSON.stringify(costed.body)).toBe(200);
    expect(costed.body.data.cost).toEqual({
      line: { id: line.id, title: "Food" },
      amount: inr(70_000),
      ofLine: 70,
      ofTotal: 6.4,
      isLarge: true,
      needsSuperAdmin: false,
    });
    expect(await changes.changes(SA, id)).toEqual([]);
    expect((await say(requestId, "accepted")).status).toBe(200);
    const [change] = await changes.changes(SA, id);
    if (!change) throw new Error("nothing was noted");
    expect(change.what).toMatchObject({
      kind: "client_request",
      request: { id: requestId },
      line: { title: "Food" },
      amount: inr(70_000),
    });
    // The contract's writer and the payment's each have one, and the Project Manager, who said yes, has none.
    const stepsOf = async (subject: string) => {
      const look = await changes.look(id, change, await changes.suite.userId(subject));
      return look.steps.map(({ title }) => title);
    };
    expect(await stepsOf(SA)).toContain("Contract: The caterer");
    expect(change.reviews.map(({ person }) => person.id)).not.toContain(changes.pmId);
    expect(change.asked).toBe(change.reviews.length);

    // The budget moves only with the family's own yes, which is then no change a second time.
    const { budget } = changes;
    expect((await budget.line(id, line.id)).approved).toEqual(inr(100_000));
    expect((await budget.line(id, line.id)).promised).toMatchObject([
      { requestId, amount: inr(70_000) },
    ]);
    await budget.at(PM, "patch", id, `/lines/${line.id}`, { estimate: inr(170_000) });
    await budget.settle(id, line, kiara);
    expect(await budget.line(id, line.id)).toMatchObject({ approved: inr(170_000), promised: [] });
    expect(await changes.changes(SA, id)).toHaveLength(1);
  });

  it("says yes to a small one with nobody looking again, and leaves its cost as it was", async () => {
    const { id, kiara, line } = await start("Small");
    const requestId = await asked(kiara, id);
    expect((await cost(requestId, line.id, 50)).body.data.cost).toMatchObject({ isLarge: false });
    expect((await say(requestId, "accepted")).status).toBe(200);
    expect(await changes.changes(SA, id)).toEqual([]);
    expect((await cost(requestId, line.id, 60)).status).toBe(409);
    expect((await read(requestId)).cost).toMatchObject({ amount: inr(5_000) });
    const audited = await auditsOf(changes.suite, requestId);
    expect(audited.map(({ afterJson }) => afterJson)).toContainEqual({
      budgetLineId: line.id,
      costAmount: "50.00",
    });
  });

  it("leaves a yes to more than 15% of the whole budget to a Super Admin", async () => {
    const { id, kiara, line } = await start("Senior");
    const requestId = await asked(kiara, id);
    await cost(requestId, line.id, 2_000);
    expect(await read(requestId)).toMatchObject({ cost: { needsSuperAdmin: true, ofTotal: 18.2 } });
    expect((await read(requestId)).can.moves).not.toContain("accepted");
    expect((await read(requestId, SA)).can.moves).toContain("accepted");
    const refused = await say(requestId, "accepted");
    expect(refused.status).toBe(403);
    expect(refused.body.error.message).toContain("Super Admin");
    expect((await say(requestId, "accepted", SA)).status).toBe(200);
  });

  it("is a change's alone, on a line of its own wedding, for who looks after it and reads the budget", async () => {
    const { id, kiara, line } = await start("Rules");
    const { line: elsewhere } = await start("Elsewhere");
    const question = await asked(kiara, id, { requestType: "question" });
    expect((await cost(question, line.id, 50)).status).toBe(409);
    const requestId = await asked(kiara, id, { topic: "hotel" });
    expect((await cost(requestId, elsewhere.id, 50)).status).toBe(400);
    expect((await cost(requestId, line.id, 0)).status).toBe(400);
    await changes.suite.prisma.projectMember.create({
      data: { projectId: id, userId: priya.userId, projectRole: "staff", status: "active" },
    });
    expect((await cost(requestId, line.id, 50, priya.subject)).status).toBe(403);
    expect((await cost(requestId, line.id, -50)).status).toBe(200);
    // The Hotel team reads a request about a hotel, and of the budget only what hotels sell.
    expect((await read(requestId, HT)).cost).toBeNull();
    expect((await read(requestId)).can.canCost).toBe(true);
    const theirs = await changes.suite.call(kiara.subject, "get", `/client-requests/${requestId}`);
    expect(theirs.status).toBe(200);
    expect(theirs.body.data).not.toHaveProperty("cost");
    expect(JSON.stringify(theirs.body)).not.toContain(line.id);
    // Put right as a question, it costs nothing.
    const { title, topic } = await read(requestId);
    const body = { title, topic, functionId: null, requestType: "question" };
    expect((await team(PM, "patch", requestId, "", body)).body.data.cost).toBeNull();
  });

  it("has no cost once it is taken off, or its line is", async () => {
    const { id, kiara } = await start("Cleared");
    const draft = await changes.budget.add(id, { title: "Dance floor" });
    const requestId = await asked(kiara, id);
    expect((await cost(requestId, draft.id, 900)).body.data.cost).toMatchObject({ ofLine: null });
    expect((await team(PM, "put", requestId, "/cost", { cost: null })).body.data.cost).toBeNull();
    await cost(requestId, draft.id, 900);
    expect((await changes.budget.at(SA, "delete", id, `/lines/${draft.id}`)).status).toBeLessThan(
      300,
    );
    expect((await read(requestId)).cost).toBeNull();
  });
});
