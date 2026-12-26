import { addDays, endOfReading, type WeddingArchiving } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ReadingEnds } from "../src/modules/closing/reading-ends.service.js";
import { FA, PM, SA, startClosing, TODAY, type ClosingSuite } from "./closing-suite.js";
import { auditsOf, messageOf } from "./functions-suite.js";

const RULE = "/admin/configurations/wedding_day.closing";
const WHY = { reason: "Their grandmother wants to see it once more" };
const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number): Date => new Date(Date.now() + days * DAY);

/**
 * The end of a family's time to read its closed wedding: the reminder, asking to archive it, a Super Admin's yes or "not
 * yet", and reading it once more (AC-15.7, Q23, D-429).
 */
describe("Archiving a wedding (e2e)", () => {
  let closing: ClosingSuite;

  beforeAll(async () => {
    closing = await startClosing("E2E-Archive");
  });
  afterAll(() => closing.day.suite.close());

  const db = () => closing.day.suite.prisma;
  /** A closed wedding that its family reads to the end of this day. */
  const closed = async (name: string, readUntil: string): Promise<string> => {
    const id = await closing.over(name);
    const window = { closedAt: inDays(-90), clientAccessUntil: endOfReading(readUntil) };
    await db().weddingProject.update({ where: { id }, data: { status: "closed", ...window } });
    return id;
  };
  const readUntil = (id: string, day: string) =>
    db().weddingProject.update({
      where: { id },
      data: { clientAccessUntil: endOfReading(day) },
    });
  const at = (subject: string, id: string, step: string, body: object = {}) =>
    closing.day.on(subject, "post", id, `/archiving/${step}`, body);
  const standing = async (id: string, subject = PM): Promise<WeddingArchiving> => {
    const res = await closing.day.on(subject, "get", id, "/archiving");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };
  const asFamily = (path: string) =>
    closing.day.suite.call(closing.family.subject, "get", `/projects/${path}`);
  const past = async (): Promise<string[]> => {
    const res = await asFamily("past-weddings");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data.items.map(({ id }: { id: string }) => id);
  };
  const look = (now?: Date) => closing.day.suite.app.get(ReadingEnds).run(now);

  it("AC-15.7: is asked for by the Project Manager, archived by a Super Admin, and loses nothing", async () => {
    const { family, hanna, told } = closing;
    const id = await closed("Asked", addDays(TODAY, 5));
    expect((await asFamily(`weddings/${id}`)).status).toBe(200);
    expect(await past()).not.toContain(id);
    const early = await at(PM, id, "ask");
    expect([early.status, messageOf(early)]).toEqual([
      409,
      expect.stringMatching(/^The family still reads this wedding, until /),
    ]);
    expect((await at(SA, id, "approve")).status).toBe(409);

    await readUntil(id, addDays(TODAY, -1));
    expect((await asFamily(`weddings/${id}`)).status).toBe(404);
    expect(await past()).toContain(id);
    for (const subject of [FA, hanna.subject, "local:sm"]) {
      const refused = [
        await closing.day.on(subject, "get", id, "/archiving"),
        await at(subject, id, "ask"),
        await at(subject, id, "approve"),
      ].map(({ status }) => status);
      expect(
        refused.every((status) => [403, 404].includes(status)),
        subject,
      ).toBe(true);
    }
    const asked = await at(PM, id, "ask");
    expect(asked.body.data).toMatchObject({
      ...{ isReading: false, archived: null, refused: null },
      asked: { by: expect.any(String), at: expect.any(String) },
    });
    expect((await at(PM, id, "ask")).status).toBe(409);
    expect(await told("closing.archive_asked", SA, id)).toBe(1);
    expect((await at(PM, id, "approve")).status).toBe(403);

    const res = await at(SA, id, "approve");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data).toMatchObject({ asked: null, archived: { by: expect.any(String) } });
    expect(await told("closing.archived", PM, id)).toBe(1);
    expect((await at(SA, id, "approve")).status).toBe(409);
    // The family is off it, and nothing else has gone; the team reads all of it as before.
    const member = { projectId: id, userId: family.userId };
    expect(await db().projectMember.findFirstOrThrow({ where: member })).toMatchObject({
      ...{ status: "removed", archivedAt: expect.any(Date) },
    });
    expect((await closing.day.on(PM, "get", id, "")).status).toBe(200);
    expect(await past()).toContain(id);
    expect((await auditsOf(closing.day.suite, id)).slice(-2)).toMatchObject([
      { afterJson: { archiving: "asked" } },
      { action: "approve", afterJson: { archived: true, familyTakenOff: 1 } },
    ]);
  });

  it("can wait: a Super Admin says not yet and why, and it can be asked again", async () => {
    const id = await closed("Not yet", addDays(TODAY, -1));
    expect((await at(SA, id, "refuse", WHY)).status).toBe(409);
    await at(PM, id, "ask");
    expect((await at(PM, id, "refuse", WHY)).status).toBe(403);
    expect((await at(SA, id, "refuse", { reason: " " })).status).toBe(400);
    expect((await at(SA, id, "refuse", WHY)).status).toBe(200);
    expect(await standing(id)).toMatchObject({ asked: null, refused: WHY, archived: null });
    expect(await closing.told("closing.archive_refused", PM, id)).toBe(1);
    expect((await at(PM, id, "ask")).body.data).toMatchObject({ refused: null });
  });

  it("AC-15.7: is read again for thirty days, by those who were on it and nobody taken off before", async () => {
    const { day, family, told } = closing;
    const id = await closed("Again", addDays(TODAY, -1));
    const cousin = await day.suite.family("cousin");
    const gone = { projectRole: "client_representative", status: "removed" } as const;
    await db().projectMember.create({
      data: { projectId: id, userId: cousin.userId, ...gone, deletedAt: new Date() },
    });
    await at(SA, id, "approve");
    expect((await at(PM, id, "read-again", WHY)).status).toBe(403);
    expect((await at(SA, id, "read-again", {})).status).toBe(400);
    const res = await at(SA, id, "read-again", WHY);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const until = addDays(TODAY, 30);
    expect(res.body.data).toMatchObject({
      ...{ readUntil: until, isReading: true, archived: null, again: WHY, againDays: 30 },
    });
    expect((await asFamily(`weddings/${id}`)).status).toBe(200);
    expect(await past()).not.toContain(id);
    expect(await told("wedding.reading_again", family.subject, id)).toBe(1);
    const theirs = await day.suite.call(cousin.subject, "get", "/projects/past-weddings");
    expect(theirs.body.data.items).toEqual([]);
    expect(
      await db().projectMember.findFirstOrThrow({
        where: { projectId: id, userId: cousin.userId },
      }),
    ).toMatchObject({ status: "removed", archivedAt: null });
    // They read it that long already.
    expect((await at(SA, id, "read-again", WHY)).status).toBe(409);
  });

  it("opens an archived wedding again with its family on it, and forgets what was asked", async () => {
    const id = await closed("Reopened", addDays(TODAY, -1));
    await at(PM, id, "ask");
    await at(SA, id, "approve");
    const res = await closing.move(SA, id, "reopen", { reason: "One more bill" });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(await standing(id)).toMatchObject({
      ...{ readUntil: null, isReading: false, archived: null, asked: null, again: null },
    });
    expect((await asFamily(`weddings/${id}`)).status).toBe(200);
    expect((await at(PM, id, "ask")).status).toBe(409);
  });

  it("reminds the family once, then asks whoever runs it once in thirty days until there is an answer", async () => {
    const { family, told } = closing;
    const later = await closed("Later", addDays(TODAY, 20));
    const soon = await closed("Soon", addDays(TODAY, 10));
    await look();
    await look();
    expect(await told("wedding.reading_ends", family.subject, soon)).toBe(1);
    expect(await told("wedding.reading_ends", family.subject, later)).toBe(0);
    expect(await told("closing.reading_over", PM, soon)).toBe(0);

    const over = await closed("Over", addDays(TODAY, -1));
    await look();
    await look();
    expect(await told("closing.reading_over", PM, over)).toBe(1);
    await look(inDays(31));
    expect(await told("closing.reading_over", PM, over)).toBe(2);
    // Asked for: now it is the Super Admins who hear of it, after a while.
    await at(PM, over, "ask");
    await look();
    expect(await told("closing.archive_asked", SA, over)).toBe(1);
    await look(inDays(31));
    expect(await told("closing.archive_asked", SA, over)).toBe(2);
    expect(await told("closing.reading_over", PM, over)).toBe(2);
    await at(SA, over, "refuse", WHY);
    await look(inDays(29));
    expect(await told("closing.reading_over", PM, over)).toBe(2);
    // Nothing of all this moved the wedding: only a yes does.
    expect((await standing(over)).archived).toBeNull();
  });

  it("follows AMPM's own number of days, and is not there while the wedding day is off", async () => {
    const { day } = closing;
    const id = await closed("Rules", addDays(TODAY, -1));
    const rule = (value: object) => day.suite.call(SA, "put", RULE, { value });
    try {
      expect((await rule({ readMonths: 3, againDays: 10 })).status).toBe(200);
      const res = await at(SA, id, "read-again", WHY);
      expect(res.body.data).toMatchObject({ readUntil: addDays(TODAY, 10), againDays: 10 });
      await day.weddingDay(false);
      expect((await asFamily("past-weddings")).status).toBe(404);
      expect((await at(SA, id, "approve")).status).toBe(404);
    } finally {
      await day.weddingDay(true);
      expect((await rule({ readMonths: 3 })).status).toBe(200);
    }
  });
});
