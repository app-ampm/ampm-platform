import { addDays, endOfReading, indiaDay, lastReadDay } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { storedDay } from "../src/db/stored-times.js";
import { FA, PM, SA, startClosing, TODAY, type ClosingSuite } from "./closing-suite.js";
import { auditsOf, messageOf } from "./functions-suite.js";
import { blockedBehind } from "./locks.js";

const RULE = "/admin/configurations/wedding_day.closing";

/** Closing a wedding, with an item left out or none, and opening it again (AC-15.5, AC-15.6, D-427). */
describe("Closing a wedding (e2e)", () => {
  let closing: ClosingSuite;

  beforeAll(async () => {
    closing = await startClosing("E2E-Closed");
  });
  afterAll(async () => {
    await readFor(3);
    await closing.day.suite.close();
  });

  const readFor = async (readMonths: number) => {
    const res = await closing.day.suite.call(SA, "put", RULE, { value: { readMonths } });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  };
  const stored = (id: string) =>
    closing.day.suite.prisma.weddingProject.findUniqueOrThrow({ where: { id } });
  /** How many records of each kind hang on a wedding. */
  const counted = async (projectId: string) => {
    const { prisma } = closing.day.suite;
    const [where, on] = [{ projectId }, { checklist: { projectId } }];
    return Promise.all([
      prisma.weddingFunction.count({ where }),
      prisma.guest.count({ where }),
      prisma.lostItem.count({ where }),
      prisma.checklistItem.count({ where: on }),
      prisma.projectFinalAccount.count({ where }),
      prisma.projectMember.count({ where }),
    ]);
  };

  it("AC-15.5: closes once every item is settled, for three months of reading, and deletes nothing", async () => {
    const { day, family, hanna, move, told } = closing;
    const projectId = await closing.over("Whole");
    await day.household(projectId, { name: "Kapoor", guests: [{ firstName: "Meera" }] });
    const early = await move(PM, projectId, "close");
    expect([early.status, messageOf(early)]).toEqual([
      409,
      expect.stringMatching(/^Still to settle: the departures, .* and the family’s feedback$/),
    ]);
    await closing.approveAccount(projectId);
    await closing.settle(projectId, ["photos_delivered"]);
    const almost = await move(PM, projectId, "close");
    expect(messageOf(almost)).toBe("Still to settle: the photos and film");
    await closing.settle(projectId);
    expect((await move(hanna.subject, projectId, "close")).status).toBe(403);
    expect((await move(FA, projectId, "close")).status).toBe(403);
    const before = await counted(projectId);

    const res = await move(PM, projectId, "close");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data.status).toBe("closed");
    const { closedAt, clientAccessUntil } = await stored(projectId);
    const readUntil = lastReadDay(TODAY, 3);
    expect(indiaDay(closedAt ?? new Date(0))).toBe(TODAY);
    expect(clientAccessUntil).toEqual(endOfReading(readUntil));
    expect(await counted(projectId)).toEqual(before);
    expect(await closing.list(PM, projectId)).toMatchObject({ closedOn: TODAY, readUntil });
    expect((await auditsOf(day.suite, projectId)).slice(-1)).toMatchObject([
      { action: "update", afterJson: { status: "closed", readUntil } },
    ]);
    expect(await told("wedding.closed", family.subject, projectId)).toBe(1);
    expect(await told("wedding.closed.team", hanna.subject, projectId)).toBe(1);
    expect(await told("wedding.closed.team", PM, projectId)).toBe(0);
    // The family still reads it, and nobody changes it.
    const theirs = await day.suite.call(family.subject, "get", `/projects/weddings/${projectId}`);
    expect(theirs.status, JSON.stringify(theirs.body)).toBe(200);
    expect((await closing.tick(PM, projectId, "photos_delivered", false)).status).toBe(409);
    expect((await move(PM, projectId, "close")).status).toBe(409);
  });

  it("doesn’t close over something that is found as somebody presses Close", async () => {
    const { day, hanna, move } = closing;
    const { prisma } = day.suite;
    const projectId = await closing.over("At once");
    await closing.approveAccount(projectId);
    await closing.settle(projectId);
    const foundBy = await day.suite.userId(hanna.subject);
    const pressed = await prisma.$transaction(async (tx) => {
      const [backend] = await tx.$queryRaw<{ pid: number }[]>`
        SELECT pg_backend_pid()::int AS pid FROM wedding_projects
        WHERE id = ${projectId}::uuid FOR NO KEY UPDATE`;
      const close = { answer: move(PM, projectId, "close") };
      await blockedBehind(prisma, backend?.pid ?? -1);
      const found = { what: "A gold earring", place: "The lobby", foundOn: storedDay(TODAY) };
      await tx.lostItem.create({ data: { projectId, ...found, foundBy } });
      return close;
    });
    const res = await pressed.answer;
    expect([res.status, messageOf(res)]).toEqual([409, "Still to settle: the lost property"]);
    expect((await stored(projectId)).status).toBe("closure");
  });

  it("AC-15.6: closes with something still open once a Super Admin allows it, and only then", async () => {
    const { hanna, leave, move, told } = closing;
    const projectId = await closing.over("Left out");
    await closing.find(projectId, "A gold earring");
    await closing.approveAccount(projectId);
    await closing.settle(projectId, ["lost_and_found"]);
    const asked = await leave(hanna.subject, projectId, "lost_and_found", "ask");
    expect(asked.status, JSON.stringify(asked.body)).toBe(200);
    expect(await told("closing.exception_asked", SA, projectId)).toBe(1);
    expect((await leave(PM, projectId, "lost_and_found", "ask")).status).toBe(409);
    expect((await leave(PM, projectId, "lost_and_found", "allow")).status).toBe(403);
    expect((await leave(hanna.subject, projectId, "lost_and_found", "allow")).status).toBe(403);
    expect(messageOf(await move(PM, projectId, "close"))).toBe(
      "Still to settle: the lost property",
    );
    expect((await leave(SA, projectId, "lost_and_found", "allow")).status).toBe(200);
    expect(await told("closing.exception_answered", hanna.subject, projectId)).toBe(1);
    expect((await move(PM, projectId, "close")).body.data?.status).toBe("closed");
    const { open, isTicked, exception } = await closing.item(projectId, "lost_and_found");
    expect({ open, isTicked }).toEqual({ open: "A gold earring is still here", isTicked: false });
    expect(exception).toMatchObject({
      ...{ status: "allowed", reason: "Nobody has claimed it", answer: "That will do" },
      cover: "The hotel keeps it for a year",
      answeredBy: expect.any(String),
    });
  });

  it("keeps leave for what was open when it was asked, and asks again about what turns up later", async () => {
    const { hanna, item, leave, move } = closing;
    const projectId = await closing.over("One more");
    const key = "lost_and_found";
    const standing = async () => (await item(projectId, key)).exception?.status ?? null;
    await closing.find(projectId, "A red shawl");
    await closing.approveAccount(projectId);
    await closing.settle(projectId, [key]);
    await leave(hanna.subject, projectId, key, "ask");
    await closing.find(projectId, "A gold ring");
    // The answer would be about more than was asked.
    const more = await leave(SA, projectId, key, "allow");
    expect([more.status, messageOf(more)]).toEqual([
      409,
      "More is open since somebody asked for this. Take that back and ask again",
    ]);
    await leave(hanna.subject, projectId, key, "back");
    await leave(hanna.subject, projectId, key, "ask");
    expect((await leave(SA, projectId, key, "allow")).status).toBe(200);
    expect(await standing()).toBe("allowed");
    // The next one is found after the yes, so it needs one of its own.
    await closing.find(projectId, "A silver watch");
    expect(await standing()).toBe("ended");
    const early = await move(PM, projectId, "close");
    expect([early.status, messageOf(early)]).toEqual([409, "Still to settle: the lost property"]);
    expect((await leave(hanna.subject, projectId, key, "ask")).status).toBe(200);
    expect((await leave(SA, projectId, key, "allow")).status).toBe(200);
    // Less being open than was asked about changes nothing.
    const { id } = await closing.day.suite.prisma.lostItem.findFirstOrThrow({
      where: { projectId, what: "A red shawl" },
    });
    await closing.day.suite.prisma.lostItem.update({
      where: { id },
      data: { deletedAt: new Date() },
    });
    expect((await move(PM, projectId, "close")).body.data?.status).toBe("closed");
  });

  it("asks about what is still open again once the wedding is opened again", async () => {
    const { day, item, leave, move } = closing;
    const projectId = await closing.over("Opened");
    const key = "lost_and_found";
    await closing.find(projectId, "A red shawl");
    await closing.approveAccount(projectId);
    await closing.settle(projectId, [key]);
    // A Super Admin may ask and answer alone: the account has had a second person already.
    await leave(SA, projectId, key, "ask");
    expect((await leave(SA, projectId, key, "allow")).status).toBe(200);
    expect((await move(PM, projectId, "close")).status).toBe(200);
    expect((await move(SA, projectId, "reopen", { reason: "One more bill" })).status).toBe(200);
    expect((await item(projectId, key)).exception?.status).toBe("ended");
    expect(messageOf(await move(PM, projectId, "close"))).toBe(
      "Still to settle: the lost property",
    );
    const row = await day.suite.prisma.checklistItem.findFirstOrThrow({
      where: { itemKey: key, checklist: { projectId } },
    });
    expect((await auditsOf(day.suite, row.id)).slice(-1)).toMatchObject([
      { beforeJson: { key, exception: "allowed" }, afterJson: { key, exception: "ended" } },
    ]);
    await leave(SA, projectId, key, "ask");
    await leave(SA, projectId, key, "allow");
    expect((await move(PM, projectId, "close")).status).toBe(200);
  });

  it("asks again after a no, takes back what was asked or allowed, and never leaves the account out", async () => {
    const { hanna, item, leave, told } = closing;
    const projectId = await closing.over("Back");
    await closing.find(projectId, "A red shawl");
    const key = "lost_and_found";
    const standing = async () => (await item(projectId, key)).exception?.status ?? null;
    await leave(hanna.subject, projectId, key, "ask");
    await leave(SA, projectId, key, "refuse");
    expect(await standing()).toBe("refused");
    await leave(PM, projectId, key, "ask");
    expect((await leave(hanna.subject, projectId, key, "back")).status).toBe(200);
    expect(await standing()).toBeNull();
    expect((await leave(hanna.subject, projectId, key, "back")).status).toBe(409);
    await leave(hanna.subject, projectId, key, "ask");
    await leave(SA, projectId, key, "allow");
    expect((await leave(PM, projectId, key, "back")).status).toBe(403);
    expect((await leave(SA, projectId, key, "back")).status).toBe(200);
    expect(await standing()).toBe("ended");
    expect(await told("closing.exception_ended", hanna.subject, projectId)).toBe(1);
    expect((await leave(FA, projectId, "final_account", "ask")).status).toBe(409);
    // Once it is settled after all, nobody needs leave for it.
    await leave(hanna.subject, projectId, key, "ask");
    await closing.clearFound(projectId);
    expect((await closing.tick(PM, projectId, key)).status).toBe(200);
    expect(await standing()).toBeNull();
    expect((await leave(PM, projectId, key, "ask")).status).toBe(409);
  });

  it("is opened again by a Super Admin alone, with why, and closes for as long as AMPM says", async () => {
    const { day, move, told } = closing;
    const projectId = await closing.over("Again");
    const why = { reason: "The caterer sent one more bill" };
    expect((await move(SA, projectId, "reopen", why)).status).toBe(409);
    await closing.approveAccount(projectId);
    await closing.settle(projectId);
    await move(PM, projectId, "close");
    const theirs = await move(PM, projectId, "reopen", why);
    expect([theirs.status, messageOf(theirs)]).toEqual([
      403,
      "Only a Super Admin can open a closed wedding again",
    ]);
    expect((await move(SA, projectId, "reopen", {})).status).toBe(400);
    // Nor is it opened by the way that a wedding starts to close, which asks for no reason.
    for (const subject of [PM, SA]) {
      const started = await move(subject, projectId, "start-closing");
      expect([started.status, messageOf(started)], subject).toEqual([
        409,
        "This wedding is closed. Open it again with a reason.",
      ]);
    }
    expect((await stored(projectId)).status).toBe("closed");
    expect((await move(SA, projectId, "reopen", why)).body.data?.status).toBe("closure");
    expect(await stored(projectId)).toMatchObject({ closedAt: null, clientAccessUntil: null });
    expect(await told("wedding.reopened.team", PM, projectId)).toBe(1);
    expect((await auditsOf(day.suite, projectId)).slice(-1)).toMatchObject([
      { beforeJson: { status: "closed" }, afterJson: { status: "closure", ...why } },
    ]);
    // What was ticked still is, so it closes with one press once it is settled.
    await readFor(1);
    expect((await closing.list(SA, projectId)).readUntil).toBe(lastReadDay(TODAY, 1));
    expect((await move(SA, projectId, "close")).body.data?.status).toBe("closed");
    const { clientAccessUntil } = await stored(projectId);
    expect(clientAccessUntil).toEqual(endOfReading(lastReadDay(TODAY, 1)));
    expect(addDays(TODAY, 27) < lastReadDay(TODAY, 1)).toBe(true);
  });
});
