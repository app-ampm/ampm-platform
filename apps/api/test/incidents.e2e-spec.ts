import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, messageOf } from "./functions-suite.js";
import { incidentsOf, MINUTE_MS, PAGE, PM } from "./incidents-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

/** What goes wrong at a wedding, who sees to it and what fixed it (TW-75, AC-14, D-411). */
describe("Incidents (e2e)", () => {
  let day: WeddingDaySuite;
  let on: ReturnType<typeof incidentsOf>;
  let hospitality: Login;
  let creative: Login;
  let id: string;
  let functionId: string;

  beforeAll(async () => {
    day = await startWeddingDay("E2E-Incidents");
    hospitality = await day.suite.staff("hl", "hospitality");
    creative = await day.suite.staff("cd", "creative");
    ({ projectId: id, functionId } = await day.dayWedding(
      "E2E-Incidents Asha",
      hospitality,
      creative,
    ));
    on = incidentsOf(day, { projectId: id, functionId });
  });
  afterAll(async () => day.suite.close());

  describe("reporting and giving (AC-14.1)", () => {
    it("is open until somebody has it, and then theirs, with a line for each", async () => {
      const before = await on.told(PM, "incidents.serious");
      const made = await on.report(
        { severity: "high", description: "By the DJ" },
        hospitality.subject,
      );
      expect(made).toMatchObject({
        status: "open",
        holder: null,
        description: "By the DJ",
        lines: [{ kind: "reported", to: null, text: null }],
        version: 1,
      });
      expect(Date.parse(made.goesUpAt ?? "") - Date.parse(made.reportedAt)).toBeGreaterThan(
        14 * MINUTE_MS,
      );
      expect(await on.told(PM, "incidents.serious")).toBe(before + 1);
      const userId = await day.suite.userId(creative.subject);
      const res = await on.give(PM, made, { userId });
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      const given = await on.now(made);
      expect(given).toMatchObject({ status: "assigned", holder: { userId }, goesUpAt: null });
      expect(given.lines.at(-1)).toMatchObject({ kind: "given", to: given.holder?.name });
      expect(await on.told(creative.subject, "incidents.given")).toBe(1);
    });

    it("may be somebody else's from the start, such as the hotel's, with a number to call", async () => {
      const holder = { name: "Mr Solanki", phone: "+91 98123 45678" };
      const made = await on.report({ holder }, creative.subject);
      expect(made).toMatchObject({ status: "assigned", holder: { userId: null, ...holder } });
      expect(made.lines.map(({ kind, to }) => [kind, to])).toEqual([
        ["reported", null],
        ["given", "Mr Solanki"],
      ]);
      // Nobody of the hotel's says here that they are on it: whoever runs the wedding does.
      expect((await on.move(hospitality.subject, made, "in_progress")).status).toBe(200);
      expect((await on.now(made)).status).toBe("in_progress");
    });

    it("tells nobody of a low one, and refuses whoever is not on the wedding and a function of another", async () => {
      const before = await on.told(PM, "incidents.reported");
      await on.report({ severity: "low" }, hospitality.subject);
      expect(await on.told(PM, "incidents.reported")).toBe(before);
      const stranger = { userId: await day.suite.userId("local:ht") };
      const res = await day.on(PM, "post", id, PAGE, on.words({ holder: stranger }));
      expect(faultsOf(res)).toEqual({ holder: "Choose someone who is on this wedding" });
      const elsewhere = await day.dayWedding("E2E-Incidents Elsewhere");
      const crossed = on.words({ functionId: elsewhere.functionId });
      expect((await day.on(PM, "post", id, PAGE, crossed)).status).toBe(404);
    });

    it("has the wedding's people and the Super Admins with their numbers", async () => {
      const { people, seniors, functions } = await on.read(id, creative.subject);
      expect(people.map(({ id: userId }) => userId)).toContain(await day.suite.userId(PM));
      expect(seniors.length).toBeGreaterThan(0);
      expect([...people, ...seniors].every((person) => "phone" in person)).toBe(true);
      expect(functions).toEqual([expect.objectContaining({ id: functionId })]);
    });
  });

  describe("whose it is to say (§7)", () => {
    it("lets whoever has it say that they are on it and that it is fixed, and nobody else of the crew", async () => {
      const userId = await day.suite.userId(creative.subject);
      const theirs = await on.report({ holder: { userId } });
      const other = await on.report({ holder: { name: "Hotel", phone: null } });
      expect((await on.move(creative.subject, other, "in_progress")).status).toBe(403);
      expect((await on.move(creative.subject, theirs, "in_progress")).status).toBe(200);
      const fixed = await on.move(creative.subject, theirs, "resolved", { text: "New bulb" });
      expect(fixed.status, JSON.stringify(fixed.body)).toBe(200);
      const { fixedAt, ...now } = await on.now(theirs);
      expect(now).toMatchObject({ status: "resolved", fix: "New bulb" });
      expect(Date.now() - Date.parse(fixedAt ?? "")).toBeLessThan(MINUTE_MS);
      expect((await on.move(creative.subject, theirs, "closed")).status).toBe(403);
      expect((await on.move(hospitality.subject, theirs, "closed")).status).toBe(403);
      expect((await on.move(PM, theirs, "closed")).status).toBe(200);
      const history = (await auditsOf(day.suite, theirs.id)).map(({ afterJson }) => afterJson);
      for (const status of ["in_progress", "resolved", "closed"]) {
        expect(history).toContainEqual(expect.objectContaining({ status }));
      }
      // That there were words, and not what they said: nothing is ever taken off the history.
      expect(history).toContainEqual(expect.objectContaining({ status: "resolved", text: true }));
      expect(JSON.stringify(history)).not.toContain("New bulb");
    });

    it("doesn't start what nobody has, and gives nothing that is fixed", async () => {
      const made = await on.report();
      const early = await on.move(PM, made, "in_progress");
      expect([early.status, messageOf(early)]).toEqual([
        409,
        "Nobody has it yet. Give it to somebody first",
      ]);
      expect((await on.move(hospitality.subject, made, "resolved")).status).toBe(200);
      const late = await on.give(PM, made, { name: "Hotel", phone: null });
      expect([late.status, messageOf(late)]).toEqual([409, "It is fixed. Open it again first"]);
    });

    it("needs words on what fixed a critical one (AC-14.3)", async () => {
      const made = await on.report({
        severity: "critical",
        holder: { name: "Hotel", phone: null },
      });
      const mute = await on.move(PM, made, "resolved");
      expect(mute.status).toBe(400);
      expect(faultsOf(mute)).toHaveProperty("text");
      expect((await on.move(PM, made, "resolved", { text: "Power is off" })).status).toBe(200);
      expect((await on.now(made)).lines.at(-1)).toMatchObject({
        kind: "fixed",
        text: "Power is off",
      });
    });

    it("comes back to whoever had it, or to nobody with its minutes afresh", async () => {
      const userId = await day.suite.userId(creative.subject);
      const theirs = await on.report({ holder: { userId } });
      await on.move(PM, theirs, "resolved", { text: "Tightened" });
      expect((await on.move(PM, theirs, "open")).status).toBe(409);
      const back = await on.move(creative.subject, theirs, "assigned", { text: "Flickers again" });
      expect(back.status, JSON.stringify(back.body)).toBe(200);
      expect(await on.now(theirs)).toMatchObject({ status: "assigned", fix: null, fixedAt: null });
      expect(await on.told(PM, "incidents.reopened")).toBe(1);
      const nobodys = await on.report({ severity: "high" });
      await on.move(PM, nobodys, "resolved");
      await on.move(PM, nobodys, "closed");
      expect((await on.move(PM, nobodys, "assigned")).status).toBe(409);
      expect((await on.move(PM, nobodys, "open")).status).toBe(200);
      expect((await on.now(nobodys)).goesUpAt).not.toBeNull();
      await on.move(PM, nobodys, "resolved");
    });

    it("refuses a change made on an older one, and takes the same press twice", async () => {
      const made = await on.report();
      expect((await on.move(PM, made, "escalated")).status).toBe(200);
      expect((await on.move(PM, made, "escalated", { version: 1 })).status).toBe(200);
      expect((await on.move(PM, made, "resolved", { version: 1 })).status).toBe(409);
      await on.move(PM, made, "resolved");
    });
  });

  describe("what it says, and what is written about it", () => {
    it("is changed by whoever runs the wedding; whoever has it says when they look again", async () => {
      const userId = await day.suite.userId(creative.subject);
      const made = await on.report({ holder: { userId } });
      const path = `${PAGE}/${made.id}`;
      const nextCheckAt = new Date(Date.now() + 30 * MINUTE_MS).toISOString();
      expect((await day.on(creative.subject, "patch", id, path, { nextCheckAt })).status).toBe(200);
      const theirs = { nextCheckAt: null, title: "Mine" };
      expect((await day.on(creative.subject, "patch", id, path, theirs)).status).toBe(403);
      const before = await on.told(PM, "incidents.serious");
      const worse = await day.on(hospitality.subject, "patch", id, path, { severity: "high" });
      expect(worse.status, JSON.stringify(worse.body)).toBe(200);
      expect(await on.now(made)).toMatchObject({
        severity: "high",
        nextCheckAt,
        status: "assigned",
      });
      expect(await on.told(PM, "incidents.serious")).toBe(before + 1);
      await on.move(PM, made, "resolved");
      expect((await day.on(PM, "patch", id, path, { title: "Late" })).status).toBe(409);
    });

    it("takes a note of anybody on the wedding, fixed or not, and tells whoever reported it", async () => {
      const made = await on.report({}, hospitality.subject);
      const path = `${PAGE}/${made.id}/notes`;
      const note = { text: "The hotel is on its way" };
      expect((await day.on(creative.subject, "post", id, path, note)).status).toBe(201);
      expect((await on.now(made)).lines.at(-1)).toMatchObject({ kind: "note", ...note });
      expect(await on.told(hospitality.subject, "incidents.said")).toBe(1);
      expect(await on.told(creative.subject, "incidents.said")).toBe(0);
      expect((await day.on(creative.subject, "post", id, path, { text: " " })).status).toBe(400);
    });
  });

  describe("who reads them (AC-14.4)", () => {
    it("is no page for whoever is not on the wedding, nor for Finance and Sales", async () => {
      const finance = await day.suite.staff("fa", "finance");
      const sales = await day.suite.staff("sm", "sales");
      for (const { subject } of [finance, sales]) {
        expect((await day.on(subject, "get", id, PAGE)).status).toBe(404);
        expect((await day.on(subject, "post", id, PAGE, on.words())).status).toBe(404);
      }
      const other = await day.dayWedding("E2E-Incidents Private");
      expect((await day.on(creative.subject, "get", other.projectId, PAGE)).status).toBe(404);
    });
  });
});
