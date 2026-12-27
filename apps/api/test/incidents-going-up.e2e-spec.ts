import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf } from "./functions-suite.js";
import { incidentsOf, MINUTE_MS, PAGE, PM } from "./incidents-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

/** A serious incident nobody has goes up by itself, and what the family sees of any (AC-14.2, AC-14.4, AC-14.5, D-411). */
describe("Incidents going up (e2e)", () => {
  let day: WeddingDaySuite;
  let on: ReturnType<typeof incidentsOf>;
  let hospitality: Login;
  let creative: Login;
  let id: string;

  beforeAll(async () => {
    day = await startWeddingDay("E2E-IncidentsUp");
    hospitality = await day.suite.staff("hl", "hospitality");
    creative = await day.suite.staff("cd", "creative");
    const wedding = await day.dayWedding("E2E-IncidentsUp Asha", hospitality, creative);
    id = wedding.projectId;
    on = incidentsOf(day, wedding);
  });
  afterAll(async () => day.suite.close());

  describe("going up by itself (AC-14.2)", () => {
    it("takes up a serious one nobody was given in time, once, and tells the Super Admins", async () => {
      const critical = await on.report({ severity: "critical" });
      const medium = await on.report();
      const low = await on.report({ severity: "low" });
      const manager = await on.told(PM, "incidents.went_up");
      const held = await on.report({
        severity: "critical",
        holder: { name: "Hotel", phone: null },
      });
      const before = await on.told("local:admin", "incidents.went_up");
      expect(await on.goUp(10)).toBe(0);
      expect(await on.goUp(16)).toBe(1);
      expect(await on.goUp(17)).toBe(0);
      expect(await on.now(critical)).toMatchObject({ status: "escalated", holder: null });
      expect((await on.now(critical)).lines.at(-1)).toMatchObject({ kind: "went_up", by: null });
      for (const quiet of [medium, low]) expect((await on.now(quiet)).status).toBe("open");
      expect(await on.told(PM, "incidents.went_up")).toBe(manager + 1);
      expect((await on.now(held)).status).toBe("assigned");
      expect(await on.told("local:admin", "incidents.went_up")).toBe(before + 1);
      const [trail] = (await auditsOf(day.suite, critical.id)).slice(-1);
      expect(trail).toMatchObject({ afterJson: { status: "escalated" } });
    });

    it("can be given to somebody afterwards, and taken up again by whoever runs the wedding", async () => {
      const made = await on.report({ severity: "high" });
      await on.goUp(16);
      expect((await on.give("local:admin", made, { name: "Hotel", phone: null })).status).toBe(200);
      expect((await on.now(made)).status).toBe("assigned");
      expect(
        (await on.move(hospitality.subject, made, "escalated", { text: "No reply" })).status,
      ).toBe(200);
      const ups = (await on.now(made)).lines.filter(({ kind }) => kind === "went_up");
      expect(ups.map(({ text }) => text).toSorted()).toEqual(["No reply", null]);
      await on.move("local:admin", made, "resolved", { text: "Sorted" });
    });

    it("counts from when the server heard of it, not from when a phone says it happened (AC-14.5)", async () => {
      const happenedAt = new Date(Date.now() - 60 * MINUTE_MS).toISOString();
      const made = await on.report({ severity: "critical", happenedAt });
      expect(made.reportedAt).toBe(happenedAt);
      // Both times are kept: what the phone said, and when AMPM heard.
      const row = await day.suite.prisma.incident.findUniqueOrThrow({ where: { id: made.id } });
      expect(row.reportedAt.toISOString()).toBe(happenedAt);
      expect(Date.now() - row.createdAt.getTime()).toBeLessThan(MINUTE_MS);
      expect(await on.goUp(1)).toBe(0);
      await on.move(PM, made, "resolved", { text: "Dry again" });
    });

    it("does nothing while the wedding day is off", async () => {
      const made = await on.report({ severity: "critical" });
      await day.weddingDay(false);
      expect(await on.goUp(20)).toBe(0);
      expect((await day.on(PM, "get", id, PAGE)).status).toBe(404);
      await day.weddingDay(true);
      await on.move(PM, made, "resolved", { text: "Dry again" });
    });
  });

  describe("what the family sees (AC-14.4)", () => {
    it("gives the family the title of what they are shown and whether it is fixed, and nothing before", async () => {
      const asha = await day.suite.family("asha", id);
      const page = `/projects/weddings/${id}${PAGE}`;
      const theirs = async () => {
        const res = await day.suite.call(asha.subject, "get", page);
        expect(res.status, JSON.stringify(res.body)).toBe(200);
        return res.body.data.items;
      };
      const made = await on.report({
        title: "The band is late",
        description: "A lorry on the road",
      });
      expect(await theirs()).toEqual([]);
      const path = `${PAGE}/${made.id}`;
      await day.on(PM, "patch", id, path, { isShownToFamily: true });
      const shown = { id: made.id, title: "The band is late" };
      expect(await theirs()).toEqual([{ ...shown, status: "being_fixed" }]);
      await on.move(PM, made, "resolved", { text: "They walked in at eight" });
      expect(await theirs()).toEqual([{ ...shown, status: "fixed" }]);
      await on.move(PM, made, "closed");
      expect(await theirs()).toEqual([]);
      const other = await day.suite.family(
        "other",
        (await day.dayWedding("E2E-Incidents B")).projectId,
      );
      expect((await day.suite.call(other.subject, "get", page)).status).toBe(404);
      expect((await day.on(asha.subject, "get", id, PAGE)).status).toBe(404);
    });
  });
});
