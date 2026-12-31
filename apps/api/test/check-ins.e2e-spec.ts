import { randomUUID } from "node:crypto";

import {
  addDays,
  indiaDay,
  insideCounts,
  type CheckInList,
  type FunctionCheckIns,
  type WeddingCheckIns,
} from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { GuestRecord } from "../src/common/guest-record.js";
import { storedDay } from "../src/db/stored-times.js";
import { GUEST_RECORDS } from "../src/modules/guest-data/guest-records.js";
import { auditsOf, messageOf, NOBODY } from "./functions-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

const PM = "local:pm";
const MINUTE_MS = 60_000;

/** Who is in the room at a function, beside what guests answered (TW-50, D-422). Every guest here is invented. */
describe("Guests checked in at a function (e2e)", () => {
  let day: WeddingDaySuite;
  let hospitality: Login;
  let creative: Login;
  let at: { readonly projectId: string; readonly functionId: string };
  let rohan = "";
  let meera = "";
  let savitri = "";

  const read = async (who = PM): Promise<FunctionCheckIns> => {
    const res = await day.on(who, "get", at.projectId, "/check-ins");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const [entry] = (res.body.data as WeddingCheckIns).functions;
    if (!entry) throw new Error("no function came back");
    return entry;
  };
  const mark = (who: string, guestIds: readonly string[], isIn = true, extra: object = {}) =>
    day.on(who, "put", at.projectId, `/check-ins/${at.functionId}`, { guestIds, isIn, ...extra });
  const onDay = (date: string) =>
    day.suite.prisma.weddingFunction.update({
      where: { id: at.functionId },
      data: { functionDate: storedDay(date) },
    });
  const headcount = async () =>
    (await day.on(PM, "get", at.projectId, "/guests/headcount")).body.data as object;
  const answers = () =>
    day.suite.prisma.guestFunctionAttendance.findMany({
      where: { functionId: at.functionId },
      orderBy: { id: "asc" },
    });

  beforeAll(async () => {
    day = await startWeddingDay("E2E-CheckIns");
    hospitality = await day.suite.staff("hanna", "hospitality");
    creative = await day.suite.staff("cd", "creative");
  });
  afterAll(async () => day.suite.close());

  /** The Kapoors: two who come, and one who said no. Their Sangeet is today. */
  beforeEach(async () => {
    at = await day.dayWedding(`E2E-CheckIns ${randomUUID().slice(0, 8)}`, hospitality, creative);
    const { guests } = await day.household(at.projectId, {
      name: "Kapoor family",
      guests: [{ firstName: "Rohan" }, { firstName: "Meera" }, { firstName: "Savitri" }],
    });
    [rohan = "", meera = "", savitri = ""] = guests.map(({ id }) => id);
    const { projectId, functionId } = at;
    await day.answer(projectId, rohan, functionId, "attending");
    await day.answer(projectId, meera, functionId, "attending");
    await day.answer(projectId, savitri, functionId, "not_attending");
    await onDay(indiaDay(new Date()));
  });

  it("counts who is in against who said yes, and changes no reply and no number", async () => {
    const before = [await answers(), await headcount()];
    expect(insideCounts(await read())).toEqual({ expected: 2, inside: 0, others: 0 });
    const res = await mark(hospitality.subject, [rohan, savitri]);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const now = await read(hospitality.subject);
    expect(res.body.data).toEqual(now);
    expect(insideCounts(now)).toEqual({ expected: 2, inside: 1, others: 1 });
    expect([...now.expected].sort()).toEqual([rohan, meera].sort());
    expect(now.inside).toContainEqual({
      ...{ guestId: rohan, at: expect.any(String), by: expect.stringContaining("hanna") },
    });
    expect([await answers(), await headcount()]).toEqual(before);
  });

  it("puts a household in once, however often it is pressed, and takes it back", async () => {
    await mark(PM, [rohan]);
    const [first] = (await read()).inside;
    expect((await mark(hospitality.subject, [rohan, meera])).status).toBe(200);
    const both = (await read()).inside;
    expect(both).toHaveLength(2);
    expect(both.find(({ guestId }) => guestId === rohan)).toEqual(first);
    expect((await mark(day.rsvp.subject, [rohan, meera], false)).status).toBe(200);
    expect((await read()).inside).toEqual([]);
    expect((await mark(PM, [rohan])).status).toBe(200);
    expect((await read()).inside).toHaveLength(1);
    const history = await auditsOf(day.suite, at.functionId);
    expect(history.map(({ afterJson }) => afterJson).filter((after) => after !== null)).toEqual(
      expect.arrayContaining([
        { isIn: true, guestIds: [meera], happenedAt: expect.any(String) },
        { isIn: false, guestIds: [rohan, meera], happenedAt: expect.any(String) },
      ]),
    );
  });

  it("lists everybody by household for the door, with no number and no allergy", async () => {
    await day.suite.prisma.guest.update({
      where: { id: rohan },
      data: { phone: "+919820055599", allergiesText: "Peanuts", dietaryPreference: "veg" },
    });
    const res = await day.on(hospitality.subject, "get", at.projectId, "/check-in-list");
    const { homes } = res.body.data as CheckInList;
    expect(homes).toMatchObject([{ name: "Kapoor family", side: "bride" }]);
    const guests = homes[0]?.guests ?? [];
    expect(guests).toHaveLength(3);
    expect(guests.find(({ id }) => id === rohan)).toEqual({
      ...{ id: rohan, salutation: null, firstName: "Rohan", lastName: null },
      ...{ ageBand: "adult", age: null, dietaryPreference: "veg" },
      replies: [{ functionId: at.functionId, status: "attending" }],
    });
    expect(JSON.stringify(res.body)).not.toMatch(/Peanuts|55599/);
  });

  it("begins with the function's own day, and only for guests of this wedding", async () => {
    await onDay(addDays(indiaDay(new Date()), 2));
    const early = await mark(PM, [rohan]);
    expect(early.status).toBe(409);
    expect(messageOf(early)).toMatch(/from the day of the function on/);
    await onDay(indiaDay(new Date()));
    const other = await day.guestWedding("E2E-CheckIns Other");
    const [stranger] = (await day.household(other)).guests;
    const wrong = await mark(PM, [rohan, stranger?.id ?? ""]);
    expect(wrong.status).toBe(409);
    expect((await read()).inside).toEqual([]);
    const nowhere = `/check-ins/${NOBODY}`;
    const body = { guestIds: [rohan], isIn: true };
    expect((await day.on(PM, "put", at.projectId, nowhere, body)).status).toBe(404);
    expect((await mark(PM, [])).status).toBe(400);
  });

  it("is for those who stand at the door, while the day and the guests are switched on", async () => {
    for (const who of [creative.subject, "local:fa", "local:client"]) {
      expect((await day.on(who, "get", at.projectId, "/check-ins")).status, who).toBe(404);
      expect((await day.on(who, "get", at.projectId, "/check-in-list")).status, who).toBe(404);
      expect((await mark(who, [rohan])).status, who).toBe(404);
    }
    const elsewhere = await day.suite.staff("elsewhere", "hospitality");
    expect((await mark(elsewhere.subject, [rohan])).status).toBe(404);
    await day.guestList(true); // which switches the day off
    expect((await day.on(PM, "get", at.projectId, "/check-ins")).status).toBe(404);
    await day.weddingDay(true);
  });

  it("takes them from a phone that had no signal, at the time they came (D-413)", async () => {
    const happenedAt = new Date(Date.now() - 20 * MINUTE_MS).toISOString();
    // Shortly after midnight that was yesterday, and nobody is let in before the function's day.
    await onDay(indiaDay(new Date(happenedAt)));
    const change = (isIn: boolean, guestIds: string[], when = happenedAt) => ({
      ...{ id: randomUUID(), kind: "guests_in", projectId: at.projectId },
      ...{ recordId: at.functionId, happenedAt: when, body: { guestIds, isIn } },
    });
    const send = async (...changes: readonly object[]) => {
      const madeBy = hospitality.userId;
      const body = { sentAt: new Date().toISOString(), madeBy, changes };
      const res = await day.suite.call(hospitality.subject, "post", "/day-phone/changes", body);
      return (res.body.data.answers as { outcome: string }[]).map(({ outcome }) => outcome);
    };
    const later = new Date(Date.now() - 10 * MINUTE_MS).toISOString();
    const list = [change(true, [rohan, meera]), change(false, [meera], later)];
    expect(await send(...list)).toEqual(["applied", "applied"]);
    // The answer was lost, and the phone sends them again.
    expect(await send(...list)).toEqual(["applied", "applied"]);
    expect((await read()).inside).toMatchObject([{ guestId: rohan, at: happenedAt }]);
    expect(await send(change(true, [NOBODY]))).toEqual(["refused"]);
  });

  it("is told to a guest who asks what AMPM holds, and stays as a number once they are erased", async () => {
    await mark(PM, [rohan]);
    const { prisma, app } = day.suite;
    const records = app.get<readonly GuestRecord[]>(GUEST_RECORDS);
    const { familyGroupId: householdId } = await prisma.guest.findUniqueOrThrow({
      where: { id: rohan },
    });
    const { projectId } = at;
    const held = await Promise.all(
      records.map((record) => record.held({ projectId, guestId: rohan, householdId })),
    );
    const came = held.flatMap(({ parts }) => parts).find(({ title }) => title === "When you came");
    expect(came?.facts).toEqual([
      { label: "Sangeet", value: expect.stringMatching(/^Came in on .+, \d\d:\d\d$/) },
    ]);
    const path = `/guests-admin/data/weddings/${projectId}/guests/${rohan}/erase`;
    const erased = await day.suite.call("local:admin", "post", path, { askedBy: "guest" });
    expect(erased.status, JSON.stringify(erased.body)).toBeLessThan(300);
    expect(insideCounts(await read())).toEqual({ expected: 2, inside: 1, others: 0 });
    expect((await mark(PM, [rohan], false)).status).toBe(409);
  });
});
