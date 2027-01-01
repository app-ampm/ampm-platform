import type { WeddingChange } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LeftOverChanges } from "../src/modules/change-reviews/left-over-changes.service.js";
import { HT, SA } from "./budget-suite.js";
import { startChanges, type ChangesSuite } from "./changes-suite.js";
import { auditsOf, DAY, FORT, LAKE } from "./functions-suite.js";
import { dayIn } from "./tasks-suite.js";
import { WEDDINGS, YEAR, type Login } from "./weddings-suite.js";

const NEXT_DAY = `${YEAR}-11-22`;
const [FROM, TO] = [`${YEAR}-11-20`, `${YEAR}-11-22`];

/**
 * A new day or a new place for a wedding, or for one of its functions (permission-matrix §8, R18, D-327): who is
 * asked to look again, at what, and what a second change does to the first.
 */
describe("A wedding's large changes (e2e)", () => {
  let changes: ChangesSuite;
  let priya: Login;

  beforeAll(async () => {
    changes = await startChanges("E2E-Moves");
    priya = await changes.suite.staff("priya", "creative");
  });
  afterAll(async () => changes.close());

  async function start(name: string): Promise<string> {
    const id = await changes.suite.wedding(name);
    const where = { userId: priya.userId };
    await changes.suite.prisma.projectMember.create({
      data: { projectId: id, ...where, projectRole: "staff", status: "active" },
    });
    return id;
  }
  const only = async (id: string, subject = SA): Promise<WeddingChange> => {
    const items = await changes.changes(subject, id);
    expect(items).toHaveLength(1);
    return items[0] as WeddingChange;
  };
  const venueOf = async (projectId: string, slug: string): Promise<string> => {
    const { prisma } = changes.suite;
    const venue = await prisma.hotelVenue.findFirstOrThrow({
      where: { hotel: { slug }, deletedAt: null },
      orderBy: { name: "asc" },
    });
    await prisma.projectHotel.createMany({
      data: [{ projectId, hotelId: venue.hotelId, hotelRole: "venue_only" }],
      skipDuplicates: true,
    });
    return venue.id;
  };
  const atHotel = (hotelVenueId: string) => ({ venueKind: "hotel_venue", hotelVenueId });

  it("has everyone with something open on the wedding look again at its new days", async () => {
    const id = await start("New days");
    await changes.work(id, "Book the tent", priya.userId);
    await changes.contracts.write(id, { title: "Flowers for three days" });
    const done = await changes.work(id, "Find a pandit", priya.userId);
    await changes.move(priya.subject, done.id, "completed");
    await changes.budget.event(id, "Sangeet");
    const haldi = await changes.budget.event(id, "Haldi");
    await changes.suite.prisma.weddingFunction.update({
      where: { id: haldi },
      data: { status: "cancelled", cancelledAt: new Date() },
    });
    const to = `${YEAR}-11-23`;
    expect((await changes.edit(id, { dateTo: to }, "", SA)).status).toBe(200);

    const change = await only(id);
    expect(change).toMatchObject({
      what: {
        kind: "wedding_dates",
        before: { dateFrom: FROM, dateTo: TO },
        after: { dateFrom: FROM, dateTo: to },
      },
      asked: 3,
      waiting: 3,
    });
    const theirs = await changes.look(id, change, priya.userId);
    expect(theirs).toMatchObject({
      title: "Look again: the wedding has new dates",
      priority: "high",
      status: "not_started",
      dueDate: dayIn(3),
      createdBy: null,
      looksAgainAt: "wedding_dates",
      steps: [{ title: "Book the tent", isDone: false }],
    });
    expect(theirs.description).toContain(`It is now 20 to 23 November ${YEAR}.`);
    // Whoever runs the wedding looks at the functions that stand; whoever changed it, only at their own contract.
    expect((await changes.look(id, change, changes.pmId)).steps).toMatchObject([
      { title: "Function: Sangeet" },
    ]);
    const admin = await changes.suite.userId(SA);
    expect((await changes.look(id, change, admin)).steps).toMatchObject([
      { title: "Contract: Flowers for three days" },
    ]);
    const heard = (userId: string, taskId: string) => changes.payments.heard(userId, taskId);
    expect(await heard(priya.userId, theirs.id)).toEqual(["task.given"]);
    const own = change.reviews.find(({ person }) => person.id === admin);
    expect(await heard(admin, own?.taskId ?? "")).toEqual([]);
    const { prisma } = changes.suite;
    const event = await prisma.auditEvent.findFirstOrThrow({ where: { entityId: theirs.id } });
    expect(event).toMatchObject({ action: "create", actorType: "system", projectId: id });
  });

  it("counts the change on the wedding until everyone has looked", async () => {
    const id = await start("Counted");
    const count = async () =>
      (await changes.suite.call(SA, "get", `${WEDDINGS}/${id}`)).body.data.changesToLookAt;
    expect(await count()).toBe(0);
    await changes.edit(id, { dateTo: `${YEAR}-11-23` }, "", SA);
    expect(await count()).toBe(1);
    const change = await only(id, "local:pm");
    expect(change.reviews).toMatchObject([{ status: "not_started", isYours: true }]);
    const taskId = change.reviews[0]?.taskId ?? "";
    expect((await changes.move("local:pm", taskId, "completed")).status).toBe(200);
    expect(await count()).toBe(0);
    expect(await changes.changes(SA, id)).toEqual([]);
  });

  it("takes in a change nobody has begun to look at, and asks nothing once it is put back", async () => {
    const id = await start("Folded");
    await changes.work(id, "Book the tent", priya.userId);
    await changes.edit(id, { dateTo: `${YEAR}-11-23` }, "", SA);
    const first = await only(id);
    await changes.edit(id, { dateTo: `${YEAR}-11-24` }, "", SA);
    const second = await only(id);
    expect(second.id).not.toBe(first.id);
    expect(second.what).toMatchObject({
      before: { dateTo: TO },
      after: { dateTo: `${YEAR}-11-24` },
    });
    const old = first.reviews.find(({ person }) => person.id === priya.userId)?.taskId ?? "";
    const { status } = (await changes.suite.call(SA, "get", `/tasks/${old}`)).body.data;
    expect(status).toBe("cancelled");
    const audited = await auditsOf(changes.suite, old);
    expect(audited.at(-1)).toMatchObject({ afterJson: { status: "cancelled" } });

    await changes.edit(id, { dateTo: TO }, "", SA);
    expect(await changes.changes(SA, id)).toEqual([]);
    const open = { projectId: id, changeId: { not: null }, status: { not: "cancelled" as const } };
    expect(await changes.suite.prisma.task.count({ where: open })).toBe(0);
  });

  it("asks again beside a look somebody has begun, and calls off the ones nobody has", async () => {
    const id = await start("Begun");
    await changes.work(id, "Book the tent", priya.userId);
    await changes.edit(id, { dateTo: `${YEAR}-11-23` }, "", SA);
    const first = await only(id);
    const begun = await changes.look(id, first, priya.userId);
    expect((await changes.move(priya.subject, begun.id, "in_progress")).status).toBe(200);
    await changes.edit(id, { dateTo: `${YEAR}-11-24` }, "", SA);
    const [second, earlier] = await changes.changes(SA, id);
    expect(second).toMatchObject({ waiting: 2, what: { before: { dateTo: `${YEAR}-11-23` } } });
    expect(earlier).toMatchObject({ id: first.id, asked: 1, waiting: 1 });
    expect(earlier?.reviews).toMatchObject([{ taskId: begun.id, status: "in_progress" }]);
  });

  it("has only those of a function look again at its new day, and nobody at a new hour", async () => {
    const id = await start("Moved");
    const sangeet = await changes.budget.event(id, "Sangeet");
    await changes.work(id, "Book the band", priya.userId, { functionId: sangeet });
    await changes.work(id, "Order the cards", await changes.suite.userId(SA));
    for (const design of [
      { title: "The stage", functionId: sangeet },
      { title: "The cards", functionId: null },
    ]) {
      const body = { ...design, category: "render", ownerUserId: priya.userId };
      const made = await changes.suite.call(
        priya.subject,
        "post",
        `${WEDDINGS}/${id}/designs`,
        body,
      );
      expect(made.status).toBe(201);
    }
    // An invitation names the day of every function, so it is looked at again with each of them.
    const suite = { title: "The suite", type: "invitation", channels: ["print"] };
    const cards = `${WEDDINGS}/${id}/invitations`;
    expect((await changes.suite.call(priya.subject, "post", cards, suite)).status).toBe(201);
    const path = `/functions/${sangeet}`;
    expect((await changes.edit(id, { startTime: "19:00" }, path)).status).toBe(200);
    expect(await changes.changes(SA, id)).toEqual([]);
    expect((await changes.edit(id, { functionDate: NEXT_DAY }, path)).status).toBe(200);
    const change = await only(id);
    expect(change).toMatchObject({
      what: { kind: "function_date", function: { name: "Sangeet" }, before: DAY, after: NEXT_DAY },
      asked: 1,
    });
    const look = await changes.look(id, change, priya.userId);
    expect(look).toMatchObject({
      title: "Look again: Sangeet has a new day",
      function: { id: sangeet },
      steps: [
        { title: "Book the band" },
        { title: "Design: The stage" },
        { title: "Invitation: The suite" },
      ],
    });
  });

  it("takes a function's first place for a decision, and the next one for a change", async () => {
    const id = await start("Placed");
    const sangeet = await changes.budget.event(id, "Sangeet");
    await changes.work(id, "Book the band", priya.userId, { functionId: sangeet });
    const [lake, fort] = [await venueOf(id, LAKE), await venueOf(id, FORT)];
    const path = `/functions/${sangeet}`;
    expect((await changes.edit(id, atHotel(lake), path)).status).toBe(200);
    expect(await changes.changes(SA, id)).toEqual([]);
    expect((await changes.edit(id, atHotel(fort), path)).status).toBe(200);
    expect((await only(id)).what).toMatchObject({
      kind: "function_venue",
      before: { id: lake },
      after: { id: fort },
    });
    // Given up, and then somewhere else: people were told of the first, so they hear of the last.
    await changes.edit(id, { venueKind: "tbd" }, path);
    expect((await only(id)).what).toMatchObject({ before: { id: lake }, after: null });
    await changes.edit(id, atHotel(lake), path);
    expect(await changes.changes(SA, id)).toEqual([]);
  });

  it("has the hotel enquiries' people look again when the main hotel changes", async () => {
    const { suite } = changes;
    const enquiryId = await suite.enquiry(suite.accountId, LAKE, "negotiating");
    const ht = await suite.userId(HT);
    await suite.prisma.hotelEnquiry.update({
      where: { id: enquiryId },
      data: { assignedUserId: ht },
    });
    const id = await suite.wedding("Main hotel", [enquiryId]);
    const hotelId = await changes.contracts.hotel(id);
    await suite.prisma.weddingProject.update({
      where: { id },
      data: { primaryHotelId: hotelId },
    });
    const { id: fort } = await suite.prisma.hotel.findUniqueOrThrow({ where: { slug: FORT } });
    const sangeet = await changes.budget.event(id, "Sangeet");
    await changes.budget.event(id, "Haldi");
    const there = atHotel(await venueOf(id, LAKE));
    expect((await changes.edit(id, there, `/functions/${sangeet}`)).status).toBe(200);
    const body = { hotelId: fort, role: "primary" };
    const put = await suite.call(SA, "post", `${WEDDINGS}/${id}/hotels`, body);
    expect(put.status, JSON.stringify(put.body)).toBeLessThan(300);
    const change = await only(id);
    expect(change.what).toMatchObject({
      kind: "main_hotel",
      before: { id: hotelId },
      after: { id: fort },
    });
    // The Hotel team opens its own tasks on any wedding, so the enquiry's person is asked, and the lead only at
    // the function held at the hotel they left.
    const steps = async (userId: string) =>
      (await changes.look(id, change, userId)).steps.map(({ title }) => title);
    expect((await steps(ht)).join()).toContain("Hotel enquiry: ");
    expect(await steps(changes.pmId)).toEqual(["Function: Sangeet"]);
  });

  it("tells a family nothing of it, and nobody out of the wedding's reach", async () => {
    const id = await start("Private");
    await changes.edit(id, { dateTo: `${YEAR}-11-23` }, "", SA);
    const kiara = await changes.suite.family("private-k", id);
    const stranger = await changes.suite.staff("stranger", "creative");
    for (const { subject } of [kiara, stranger]) {
      const res = await changes.suite.call(subject, "get", `${WEDDINGS}/${id}/changes`);
      expect([403, 404], subject).toContain(res.status);
    }
  });

  it("gives out what no job ever got to, and nothing twice", async () => {
    const id = await start("Left over");
    const { prisma, app } = changes.suite;
    const facts = {
      kind: "wedding_dates",
      before: { dateFrom: FROM, dateTo: TO },
      after: { dateFrom: FROM, dateTo: `${YEAR}-11-23` },
    };
    const changedByUserId = await changes.suite.userId(SA);
    const change = { projectId: id, kind: "wedding_dates" as const, factsJson: facts };
    const { id: changeId } = await prisma.weddingChange.create({
      data: { ...change, changedByUserId, createdAt: new Date(Date.now() - 3_600_000) },
    });
    const sweep = app.get(LeftOverChanges);
    expect((await sweep.run()).failed).toBe(0);
    expect(await only(id)).toMatchObject({ id: changeId, asked: 1 });
    await sweep.run(new Date(Date.now() + 1));
    expect(await prisma.task.count({ where: { changeId } })).toBe(1);
  });
});
