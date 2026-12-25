import type { GuestReport, ReportFile } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NOBODY } from "./functions-suite.js";
import { startGuests, type GuestsSuite } from "./guests-suite.js";
import type { Login } from "./weddings-suite.js";

const REPORT = "/projects-admin/reports/guests";

/** How the guests of the weddings answered (TW-83, §5.16, AC-30.1 to AC-30.3, D-377): who runs it, and who keeps it. */
describe("The report on guests (e2e)", () => {
  let guests: GuestsSuite;
  let host: Login;
  let manager: Login;
  let creative: Login;
  let mine: string;
  let far: string;
  let haldi: string;
  let sangeet: string;
  const get = (subject: string, path = "") => guests.suite.call(subject, "get", `${REPORT}${path}`);
  const report = async (subject: string, query = ""): Promise<GuestReport> => {
    const res = await get(subject, query);
    expect(res.status, subject).toBe(200);
    return res.body.data as GuestReport;
  };

  beforeAll(async () => {
    guests = await startGuests("E2E-GuestReport");
    const { suite } = guests;
    host = await suite.staff("host", "hospitality");
    manager = await suite.staff("manager", "project_manager");
    creative = await suite.staff("creative", "creative");
    mine = await guests.guestWedding("Mine", host, manager, creative);
    far = await guests.wedding("Far");
    haldi = (await guests.add(mine, { name: "Haldi" })).id;
    sangeet = (await guests.add(mine, { name: "Sangeet" })).id;
    const { guests: people } = await guests.household(mine, {
      name: "Kapoor family",
      guests: [
        { firstName: "Meera", dietaryPreference: "jain", functionIds: [haldi] },
        { firstName: "Dev", dietaryPreference: "non_veg", functionIds: [haldi] },
        { firstName: "Tara", ageBand: "child", age: 6, functionIds: [haldi] },
        { firstName: "Om", functionIds: [haldi] },
      ],
    });
    const said = { respondedAt: new Date(), responseSource: "ampm_call" } as const;
    for (const [at, status] of ["attending", "attending", "attending", "tentative"].entries()) {
      await suite.prisma.guestFunctionAttendance.updateMany({
        where: { guestId: people[at]?.id ?? "" },
        data: { ...said, status: status as "attending" },
      });
    }
  });
  afterAll(() => guests.suite.close());

  it("AC-30.1: counts each function as its headcount does, and each person once", async () => {
    const { items, summary, truncated } = await report(guests.rsvp.subject);
    expect(items.map(({ name, wedding }) => [wedding, name])).toEqual([
      [{ id: mine, name: "E2E-GuestReport Mine" }, "Haldi"],
      [{ id: mine, name: "E2E-GuestReport Mine" }, "Sangeet"],
    ]);
    const headcount = await guests.on(guests.rsvp.subject, "get", mine, "/guests/headcount");
    const { functions, people, households } = headcount.body.data;
    expect(items.map(({ wedding: _wedding, ...fn }) => fn)).toEqual(functions);
    expect(summary).toEqual({ people, households });
    expect(summary.people).toEqual({ invited: 4, coming: 3, waiting: 1 });
    expect(truncated).toBe(false);
  });

  it("is read a page at a time, and of one wedding alone", async () => {
    const first = await report(guests.rsvp.subject, "?limit=1");
    expect(first).toMatchObject({ items: [{ id: haldi }], nextCursor: haldi });
    const next = await report(guests.rsvp.subject, `?limit=1&cursor=${haldi}`);
    expect(next).toMatchObject({ items: [{ id: sangeet }], nextCursor: null });
    const one = await report("local:admin", `?projectId=${mine}`);
    expect(one.items.map(({ id }) => id)).toEqual([haldi, sangeet]);
    for (const wedding of [far, NOBODY]) {
      expect((await get(guests.rsvp.subject, `?projectId=${wedding}`)).status).toBe(404);
    }
  });

  it("AC-30.2: is run and kept by the roles §5.16 names, on their own weddings", async () => {
    const statusOf = async (subject: string) => [
      (await get(subject, `?projectId=${mine}`)).status,
      (await get(subject, `/export?projectId=${mine}`)).status,
    ];
    expect(await statusOf("local:admin")).toEqual([200, 200]);
    expect(await statusOf(guests.rsvp.subject)).toEqual([200, 200]);
    expect(await statusOf(manager.subject)).toEqual([200, 200]);
    // Hospitality reads it, and takes no file of it.
    expect(await statusOf(host.subject)).toEqual([200, 404]);
    for (const subject of [creative.subject, "local:fa", "local:ht", "local:client"]) {
      expect(await statusOf(subject), subject).toEqual([404, 404]);
    }
  });

  it("AC-30.3: leaves as numbers alone, with a note of who took it", async () => {
    const res = await get(guests.rsvp.subject, `/export?projectId=${mine}`);
    const { csv, rowCount } = res.body.data as ReportFile;
    const [head = "", first = ""] = csv.split("\r\n");
    const cells = first.split(",");
    const row = Object.fromEntries(head.split(",").map((name, at) => [name, cells[at]]));
    expect(rowCount).toBe(2);
    expect(row).toMatchObject({
      Function: "Haldi",
      Asked: "4",
      Coming: "3",
      Maybe: "1",
      "Veg plates": "1",
      "Non-veg plates": "1",
      "Food not asked": "1",
      "Children coming": "1",
    });
    expect(csv).not.toMatch(/Meera|Kapoor|Tara/);
    const note = await guests.suite.prisma.auditEvent.findFirst({
      where: { entityType: "report", action: "export", actorUserId: guests.rsvp.userId },
      orderBy: { id: "desc" },
      select: { projectId: true, afterJson: true },
    });
    expect(note).toMatchObject({ projectId: mine, afterJson: { report: "guests", rowCount: 2 } });
  });

  it("is not there while guests are switched off, though the other reports are", async () => {
    await guests.guestList(false);
    expect((await get("local:admin")).status).toBe(404);
    expect((await get("local:admin", "/export")).status).toBe(404);
    const other = await guests.suite.call("local:admin", "get", "/projects-admin/reports/weddings");
    expect(other.status).toBe(200);
    await guests.guestList(true);
  });
});
