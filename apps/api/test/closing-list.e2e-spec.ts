import { addDays, type ClosingKey } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, PM, SA, startClosing, TODAY, type ClosingSuite } from "./closing-suite.js";
import { auditsOf, messageOf } from "./functions-suite.js";

/** What is settled before a wedding is closed (TW-45, AC-15.1 to AC-15.3, D-427). */
describe("The closing list (e2e)", () => {
  let closing: ClosingSuite;

  beforeAll(async () => {
    closing = await startClosing("E2E-Closing");
  });
  afterAll(async () => closing.day.suite.close());

  /** Two of one household who fly home today. */
  const flying = async (projectId: string) => {
    const { day, hanna } = closing;
    const { id: sangeet } = await day.add(projectId, {});
    const names = [{ firstName: "Rohan" }, { firstName: "Meera" }];
    const home = await day.household(projectId, { name: "Kapoor", guests: names });
    const guestIds = home.guests.map(({ id }) => id);
    for (const id of guestIds) await day.answer(projectId, id, sangeet, "attending");
    const flight = { mode: "flight", number: "6E 2132", from: null, to: "Mumbai", time: "20:15" };
    const res = await day.on(hanna.subject, "post", projectId, "/travel", {
      ...{ householdId: home.id, direction: "departure", guestIds, date: TODAY },
      ...{ ...flight, needsPickup: false, notes: null },
    });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    // Nobody leaves a wedding that hasn't begun.
    const dateFrom = new Date(addDays(TODAY, -2));
    await day.suite.prisma.weddingProject.update({ where: { id: projectId }, data: { dateFrom } });
    return guestIds;
  };
  const refused = (res: { status: number; body: unknown }) => [res.status, messageOf(res as never)];

  it("AC-15.1: isn’t ticked while guests are still here, and names them", async () => {
    const { day, hanna, tick } = closing;
    const projectId = await closing.over("Leaving");
    const guestIds = await flying(projectId);
    const open = "Rohan and Meera haven’t left yet";
    expect((await closing.item(projectId, "departures")).open).toBe(open);
    expect(refused(await tick(hanna.subject, projectId, "departures"))).toEqual([409, open]);
    await day.on(hanna.subject, "put", projectId, "/departures", { guestIds, outcome: "left" });
    const res = await tick(hanna.subject, projectId, "departures");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const [departures] = res.body.data.items;
    expect(departures).toMatchObject({ key: "departures", isTicked: true, open: null, version: 2 });
    expect(departures.tickedBy).toEqual(expect.any(String));
    expect(res.body.data).toMatchObject({ settled: 1, total: 8 });
  });

  it("AC-15.2: isn’t ticked while something found is still here, and opens again with the next", async () => {
    const projectId = await closing.over("Found");
    await closing.find(projectId, "A gold earring");
    const open = "A gold earring is still here";
    expect(refused(await closing.tick(PM, projectId, "lost_and_found"))).toEqual([409, open]);
    await closing.clearFound(projectId);
    expect((await closing.tick(PM, projectId, "lost_and_found")).status).toBe(200);
    expect((await closing.list(PM, projectId)).settled).toBe(1);
    // What is found after the tick opens it again, and the tick stays for whoever set it.
    await closing.find(projectId, "A red shawl");
    expect(await closing.item(projectId, "lost_and_found")).toMatchObject({
      isTicked: true,
      open: "A red shawl is still here",
    });
    expect((await closing.list(PM, projectId)).settled).toBe(0);
  });

  it("AC-15.3: isn’t ticked while a vendor the family chose hasn’t finished, and names them", async () => {
    const { day } = closing;
    const projectId = await closing.over("Vendors");
    const { subject: vera } = await day.suite.staff("vc-c", "vendor_coordinator", projectId);
    const optionId = await day.vendorOn(projectId, "Shree Caterers");
    expect(refused(await closing.tick(vera, projectId, "vendors_finished"))).toEqual([
      409,
      "E2E-Closing Shree Caterers hasn’t finished yet",
    ]);
    const by = await day.suite.userId(PM);
    await day.suite.prisma.vendorAssignment.update({
      where: { id: optionId },
      data: { status: "completed", completionConfirmedAt: new Date(), completionConfirmedBy: by },
    });
    const { status, body } = await closing.tick(vera, projectId, "vendors_finished");
    expect(status, JSON.stringify(body)).toBe(200);
    // A Vendor Coordinator reads their own item, and how many of all of them are settled.
    expect(body.data.items.map(({ key }: { key: ClosingKey }) => key)).toEqual([
      "vendors_finished",
    ]);
    expect(body.data).toMatchObject({ settled: 1, total: 8 });
  });

  it("gives each role the items it settles, and hides the others", async () => {
    const { hanna, day, family } = closing;
    const projectId = await closing.over("Roles");
    const keys = async (subject: string) =>
      (await closing.list(subject, projectId)).items.map(({ key }) => key);
    expect(await keys(PM)).toHaveLength(8);
    expect(await keys(SA)).toHaveLength(8);
    expect(await keys(hanna.subject)).toEqual(["departures", "lost_and_found"]);
    expect(await keys(FA)).toEqual(["vendors_paid", "last_invoice", "final_account"]);
    for (const subject of ["local:ht", "local:sm", family.subject]) {
      expect((await day.on(subject, "get", projectId, "/closing-list")).status, subject).toBe(404);
    }
    expect((await closing.tick(hanna.subject, projectId, "vendors_paid")).status).toBe(404);
    expect((await closing.tick(FA, projectId, "photos_delivered")).status).toBe(404);
    // Somebody of the same role who isn't on this wedding finds nothing of it.
    for (const role of ["hospitality", "vendor_coordinator"]) {
      const { subject } = await day.suite.staff(`x-${role}`, role);
      const { status } = await day.on(subject, "get", projectId, "/closing-list");
      expect(status, role).toBe(404);
      const key = role === "hospitality" ? "departures" : "vendors_finished";
      const path = `/closing-list/${key}`;
      const tick = { isTicked: true, version: 1 };
      expect((await day.on(subject, "put", projectId, path, tick)).status, role).toBe(404);
    }
  });

  it("keeps the first tick, refuses one made on an older list, and takes one back", async () => {
    const { day, hanna, tick } = closing;
    const projectId = await closing.over("Twice");
    const first = await tick(PM, projectId, "photos_delivered");
    expect(first.status).toBe(200);
    const again = await tick(SA, projectId, "photos_delivered");
    const photos = (res: typeof first) =>
      res.body.data.items.find(({ key }: { key: string }) => key === "photos_delivered");
    expect(photos(again)).toEqual(photos(first));
    const older = { isTicked: false, version: 1 };
    const path = "/closing-list/photos_delivered";
    expect((await day.on(PM, "put", projectId, path, older)).status).toBe(409);
    expect(photos(await tick(PM, projectId, "photos_delivered", false))).toMatchObject({
      ...{ isTicked: false, tickedBy: null, tickedAt: null, version: 3 },
    });
    const { id: entityId } = await day.suite.prisma.checklistItem.findFirstOrThrow({
      where: { itemKey: "photos_delivered", checklist: { projectId } },
    });
    expect(await auditsOf(day.suite, entityId)).toMatchObject([
      { action: "update", projectId, afterJson: { key: "photos_delivered", isTicked: true } },
      { action: "update", afterJson: { isTicked: false } },
    ]);
    // Two at once make one list, not two.
    const other = await closing.over("Together");
    const both = await Promise.all([
      tick(hanna.subject, other, "departures"),
      tick(PM, other, "feedback_asked"),
    ]);
    expect(both.map(({ status }) => status)).toEqual([200, 200]);
    expect(await day.suite.prisma.checklist.count({ where: { projectId: other } })).toBe(1);
  });

  it("has nothing to tick before the wedding is being closed, or without the switch", async () => {
    const { day, tick } = closing;
    const projectId = await closing.over("Early");
    const live = { where: { id: projectId }, data: { status: "live" } } as const;
    await day.suite.prisma.weddingProject.update(live);
    expect(refused(await tick(PM, projectId, "feedback_asked"))).toEqual([
      409,
      "This wedding isn’t being closed yet",
    ]);
    await day.weddingDay(false);
    expect((await day.on(PM, "get", projectId, "/closing-list")).status).toBe(404);
    expect((await closing.move(PM, projectId, "close")).status).toBe(404);
    await day.weddingDay(true);
  });
});
