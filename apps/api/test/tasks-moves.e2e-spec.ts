import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { auditsOf, faultsOf } from "./functions-suite.js";
import { dayIn, SA, startTasks, type TasksSuite } from "./tasks-suite.js";
import type { Login } from "./weddings-suite.js";

/** Where a task stands (permission-matrix §7, "Task"), and what one waits for (§5.13). */
describe("Moving a task along (e2e)", () => {
  let tasks: TasksSuite;
  let wedding: string;
  let manager: Login;
  let designer: Login;
  let driver: Login;

  beforeAll(async () => {
    tasks = await startTasks("E2E-TaskMoves");
    wedding = await tasks.functions.wedding("Kapoor");
    manager = await tasks.suite.staff("manager", "project_manager", wedding);
    designer = await tasks.suite.staff("designer", "creative", wedding);
    driver = await tasks.suite.staff("driver", "hospitality", wedding);
  });
  afterAll(async () => tasks.suite.close());

  /** One the manager gave the designer. */
  const given = (extra: object = {}) =>
    tasks.give({ projectId: wedding, ownerUserId: designer.userId, ...extra }, manager.subject);

  describe("who moves it", () => {
    let id: string;
    beforeEach(async () => {
      id = (await given()).id;
    });

    it("whoever does it starts it, gets stuck, goes on and finishes; a tick by mistake is undone", async () => {
      const { subject } = designer;
      expect((await tasks.move(subject, id, "in_progress")).body.data.status).toBe("in_progress");
      const stuck = await tasks.move(subject, id, "blocked", "The printer is closed");
      expect(stuck.body.data).toMatchObject({
        status: "blocked",
        blockedReason: "The printer is closed",
      });
      const on = await tasks.move(subject, id, "in_progress");
      expect(on.body.data).toMatchObject({ blockedReason: null, closedAt: null });
      const done = await tasks.move(subject, id, "completed");
      expect(done.body.data.closedAt).not.toBeNull();
      const undone = await tasks.move(subject, id, "in_progress");
      expect(undone.body.data).toMatchObject({ status: "in_progress", closedAt: null });
      const events = await auditsOf(tasks.suite, id);
      expect(events.map(({ afterJson }) => afterJson).slice(1)).toMatchObject([
        { status: "in_progress" },
        { status: "blocked" },
        { status: "in_progress" },
        { status: "completed" },
        { status: "in_progress" },
      ]);
    });

    it("the wedding's Project Manager and a Super Admin move it too; a colleague on the wedding doesn't", async () => {
      expect((await tasks.move(driver.subject, id, "completed")).status).toBe(403);
      expect((await tasks.move(manager.subject, id, "completed")).status).toBe(200);
      expect((await tasks.move(SA, id, "in_progress")).status).toBe(200);
    });

    it("whoever gave it out cancels it, whoever does it can't, and it stays cancelled", async () => {
      const refused = await tasks.move(designer.subject, id, "cancelled");
      expect(refused.status).toBe(403);
      expect((await tasks.move(manager.subject, id, "cancelled")).status).toBe(200);
      const again = await tasks.move(SA, id, "in_progress");
      expect(again.status).toBe(409);
      expect(again.body.error.message).toBe("This task is cancelled");
    });

    it("refuses a move that is not in the table, whoever asks", async () => {
      expect((await tasks.move(SA, id, "not_started")).status).toBe(409);
      await tasks.move(SA, id, "completed");
      expect((await tasks.move(SA, id, "completed")).status).toBe(409);
      expect((await tasks.move(SA, id, "cancelled")).status).toBe(409);
      expect((await tasks.move(SA, id, "blocked", "x")).status).toBe(409);
    });

    it("needs to know what it is stuck on", async () => {
      expect(faultsOf(await tasks.move(designer.subject, id, "blocked"))).toHaveProperty(
        "blockedReason",
      );
    });
  });

  describe("what waits for what", () => {
    const wait = (id: string, taskId: string, subject = manager.subject) =>
      tasks.at(subject, "post", `/${id}/waits-for`, { taskId });

    it("can't start or finish before what it waits for, and then can", async () => {
      const print = await given({ title: "Print the cards", dueDate: dayIn(5) });
      const proof = await given({ title: "Agree the proof", dueDate: dayIn(2) });
      const linked = await wait(print.id, proof.id);
      expect(linked.status).toBe(201);
      expect(linked.body.data).toMatchObject({
        waitingFor: 1,
        links: { waitsFor: [{ id: proof.id, title: "Agree the proof" }], holdsUp: [] },
      });
      const held = await tasks.read(manager.subject, proof.id);
      expect(held.links).toMatchObject({ waitsFor: [], holdsUp: [{ id: print.id }] });

      expect((await tasks.move(designer.subject, print.id, "in_progress")).status).toBe(409);
      expect((await tasks.move(designer.subject, print.id, "completed")).status).toBe(409);
      expect((await tasks.move(designer.subject, proof.id, "completed")).status).toBe(200);
      expect((await tasks.read(designer.subject, print.id)).waitingFor).toBe(0);
      expect((await tasks.move(designer.subject, print.id, "in_progress")).status).toBe(200);
    });

    it("never goes round in a circle, waits for itself, or waits twice", async () => {
      const [a, b, c] = [await given(), await given(), await given()];
      expect((await wait(a.id, b.id)).status).toBe(201);
      expect((await wait(b.id, c.id)).status).toBe(201);
      expect(faultsOf(await wait(c.id, a.id))).toHaveProperty("taskId");
      expect(faultsOf(await wait(a.id, a.id))).toHaveProperty("taskId");
      expect((await wait(a.id, b.id)).status).toBe(409);
      const off = `/${a.id}/waits-for/${b.id}`;
      expect((await tasks.at(manager.subject, "delete", off)).body.data.waitingFor).toBe(0);
      expect((await tasks.at(manager.subject, "delete", off)).status).toBe(404);
      expect((await wait(c.id, a.id)).status, "the circle is open now").toBe(201);
    });

    it("waits only for a task of its own wedding that is still open", async () => {
      const one = await given();
      const elsewhere = await tasks.functions.wedding("Shah");
      const theirs = await tasks.give({ projectId: elsewhere });
      const ampms = await tasks.give({ title: "AMPM's own" });
      const done = await given();
      await tasks.move(designer.subject, done.id, "completed");
      for (const id of [theirs.id, ampms.id, done.id]) {
        expect(faultsOf(await wait(one.id, id, SA))).toHaveProperty("taskId");
      }
    });

    it("is freed when what it waits for is taken off", async () => {
      const [print, proof] = [await given(), await given()];
      await wait(print.id, proof.id);
      expect((await tasks.at(manager.subject, "delete", `/${proof.id}`)).status).toBe(200);
      const freed = await tasks.read(manager.subject, print.id);
      expect(freed).toMatchObject({ waitingFor: 0, links: { waitsFor: [] } });
    });

    it("is its wedding's team's: Sales don't see it, and a designer's role can't undo it", async () => {
      const [a, b] = [await given(), await given()];
      await wait(a.id, b.id, designer.subject);
      const off = `/${a.id}/waits-for/${b.id}`;
      expect((await tasks.at(designer.subject, "delete", off)).status).toBe(404);
      const sales = await tasks.suite.staff("seller", "sales");
      const theirs = await tasks.give({ projectId: wedding, ownerUserId: sales.userId });
      expect((await tasks.read(sales.subject, theirs.id)).links).toBeNull();
    });
  });

  it("stays as it was once its wedding is closed", async () => {
    const closing = await tasks.functions.wedding("Closing");
    const { id } = await tasks.give({ projectId: closing });
    const { prisma } = tasks.suite;
    const standing = { status: "closed" as const };
    await prisma.weddingProject.update({ where: { id: closing }, data: standing });
    expect((await tasks.move(SA, id, "completed")).status).toBe(409);
    expect((await tasks.at(SA, "patch", `/${id}`, { title: "x" })).status).toBe(409);
    expect((await tasks.at(SA, "post", `/${id}/comments`, { body: "x" })).status).toBe(409);
    expect((await tasks.at(SA, "delete", `/${id}`)).status).toBe(409);
    expect((await tasks.at(SA, "get", `/${id}`)).status).toBe(200);
    const body = { title: "x", projectId: closing, ownerUserId: manager.userId };
    expect((await tasks.at(SA, "post", "", body)).status).toBeGreaterThanOrEqual(400);
  });
});
