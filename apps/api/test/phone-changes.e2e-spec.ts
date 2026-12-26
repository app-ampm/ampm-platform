import { randomUUID } from "node:crypto";

import type { Incident, PhoneChange, PhoneChangeAnswer, WeddingReadiness } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { incidentsOf } from "./incidents-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

const PM = "local:pm";
const MINUTE_MS = 60_000;
/** So many minutes ago, as a phone writes it down. */
const ago = (minutes: number) => new Date(Date.now() - minutes * MINUTE_MS).toISOString();

type Method = Parameters<WeddingDaySuite["on"]>[1];
/** A change without what every one of them has. */
type Told<Change> = Change extends PhoneChange
  ? Omit<Change, "id" | "projectId" | "happenedAt"> & { id?: string; happenedAt?: string }
  : never;

/** What somebody did on a phone without a signal, once it reaches AMPM (AC-33.2, AC-33.3, D-413). */
describe("changes a phone made without a signal (e2e)", () => {
  let day: WeddingDaySuite;
  let at: { projectId: string; functionId: string };
  let hospitality: Login;

  const change = (told: Told<PhoneChange>, projectId = at.projectId) =>
    ({ id: randomUUID(), projectId, happenedAt: ago(20), ...told }) as PhoneChange;
  const post = (subject: string, changes: readonly object[], sentAt = ago(0)) =>
    day.suite.call(subject, "post", "/day-phone/changes", { sentAt, changes });
  const send = async (subject: string, ...changes: readonly object[]) => {
    const res = await post(subject, changes);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data.answers as PhoneChangeAnswer[];
  };
  const outcomes = async (subject: string, ...changes: readonly object[]) =>
    (await send(subject, ...changes)).map(({ outcome }) => outcome);
  const written = (id: string) => day.suite.prisma.phoneChange.findUnique({ where: { id } });
  const does = async (method: Method, path: string, body?: object) => {
    const res = await day.on(PM, method, at.projectId, path, body);
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
    return res.body.data;
  };
  /** A new cue of the function, as it then stands. */
  const cue = async (title: string) => {
    const startsAt = ago(-60);
    const rest = { endsAt: null, notes: null, caller: null, vendorOptionId: null };
    await does("post", "/run-of-show/cues", {
      functionId: at.functionId,
      title,
      startsAt,
      ...rest,
    });
    return day.suite.prisma.runOfShowItem.findFirstOrThrow({
      where: { projectId: at.projectId, cue: title },
    });
  };
  const check = async (title: string) => {
    const path = `/readiness/functions/${at.functionId}/checks`;
    const { functions } = (await does("post", path, { title })) as WeddingReadiness;
    const found = functions[0]?.checks?.find((each) => each.title === title);
    if (!found) throw new Error("no check was added");
    return found;
  };
  const checkNow = (id: string) =>
    day.suite.prisma.checklistItem.findUniqueOrThrow({ where: { id } });

  beforeAll(async () => {
    day = await startWeddingDay("E2E-PhoneChanges");
    hospitality = await day.suite.staff("Hanna", "hospitality");
    at = await day.dayWedding("Changes", hospitality);
    await day.startChecks(at.projectId);
  });
  afterAll(() => day.suite.close());

  it("are made in their order, each at the time it really happened", async () => {
    const doors = await cue("Doors open");
    const report = change({
      kind: "incident_report",
      happenedAt: ago(10),
      body: {
        ...{ functionId: at.functionId, category: "venue", severity: "high" },
        ...{ title: "The lights went out", description: null, holder: null },
      },
    });
    const move = { kind: "cue_move", recordId: doors.id } as const;
    const sent = [
      change({
        ...{ ...move, seen: "pending", happenedAt: ago(30) },
        body: { status: "in_progress", skipReason: null },
      }),
      change({
        ...{ ...move, seen: "in_progress", happenedAt: ago(15) },
        body: { status: "done", skipReason: null },
      }),
      report,
    ];
    expect(await outcomes(PM, ...sent)).toEqual(["applied", "applied", "applied"]);

    const now = await day.suite.prisma.runOfShowItem.findUniqueOrThrow({ where: { id: doors.id } });
    expect(now).toMatchObject({ status: "done", version: 3 });
    expect(now.actualStart?.toISOString()).toBe(sent[0]?.happenedAt);
    expect(now.actualEnd?.toISOString()).toBe(sent[1]?.happenedAt);
    const { read } = incidentsOf(day, at);
    const told = (await read()).incidents.find(({ id }) => id === report.id);
    expect(told).toMatchObject({ title: "The lights went out", reportedAt: report.happenedAt });

    // The answer got lost and the phone sends them all again: nothing is done twice.
    expect(await outcomes(PM, ...sent)).toEqual(["applied", "applied", "applied"]);
    expect((await read()).incidents.filter(({ title }) => title === told?.title)).toHaveLength(1);
    expect(await day.suite.prisma.runOfShowItem.findUnique({ where: { id: doors.id } })).toEqual(
      now,
    );
    expect(await written(report.id)).toMatchObject({ outcome: "applied", request: null });
  });

  it("don't win over what somebody else decided meanwhile, and are written down", async () => {
    const { id: recordId, version } = await cue("Entry of the couple");
    const skipped = { status: "skipped", skipReason: "They are late", version };
    await does("put", `/run-of-show/cues/${recordId}/status`, skipped);
    const mine = change({
      ...{ kind: "cue_move", recordId, seen: "pending" },
      body: { status: "done", skipReason: null },
    });
    const [answer] = await send(PM, mine);
    expect(answer).toMatchObject({ outcome: "clashed", message: /theirs stands/ });
    const now = await day.suite.prisma.runOfShowItem.findUnique({ where: { id: recordId } });
    expect(now).toMatchObject({ status: "skipped", skipReason: "They are late" });
    expect(await written(mine.id)).toMatchObject({
      ...{ outcome: "clashed", stands: "skipped", recordId, kind: "cue_move" },
      request: { body: { status: "done" }, seen: "pending" },
    });
    expect((await send(PM, mine))[0]).toEqual(answer);
  });

  it("hold where the record still stands as the phone saw it, whatever else was changed", async () => {
    const { id: recordId } = await check("Generator tested");
    await does("patch", `/readiness/checks/${recordId}`, { title: "Both generators tested" });
    const done = { status: "done", blockedReason: null } as const;
    const mark = change({ kind: "check_mark", recordId, seen: "pending", body: done });
    expect(await outcomes(PM, mark)).toEqual(["applied"]);
    const now = await checkNow(recordId);
    expect(now).toMatchObject({ status: "done", title: "Both generators tested" });
    expect(now.completedAt?.toISOString()).toBe(mark.happenedAt);
    // Somebody opens it again, and the phone sends its own once more: it was taken, and is not made anew.
    const { version } = now;
    await does("put", `/readiness/checks/${recordId}/status`, { status: "pending", version });
    expect(await outcomes(PM, mark)).toEqual(["applied"]);
    expect((await checkNow(recordId)).status).toBe("pending");
  });

  it("keep the words of an incident that somebody else fixed first", async () => {
    const { report, move, now } = incidentsOf(day, at);
    const holder = { name: "The hotel", phone: null };
    const incident: Incident = await report({ title: "A pipe leaks", holder });
    await move(PM, incident, "resolved", { text: "The hotel closed the valve" });
    const mine = change({
      ...{ kind: "incident_move", recordId: incident.id, seen: "assigned" },
      body: { status: "resolved", text: "Moved the buffet away from it" },
    });
    const note = change({
      ...{ kind: "incident_note", recordId: incident.id, happenedAt: ago(5) },
      body: { text: "The carpet is wet" },
    });
    expect(await outcomes(PM, mine, note)).toEqual(["clashed", "applied"]);
    expect(await outcomes(PM, mine, note)).toEqual(["clashed", "applied"]);
    const { fix, lines } = await now(incident);
    expect(fix).toBe("The hotel closed the valve");
    const notes = lines.filter(({ kind }) => kind === "note").map(({ text }) => text);
    expect(notes).toEqual(["Moved the buffet away from it", "The carpet is wet"]);
  });

  it("give an incident only where nobody else has it meanwhile", async () => {
    const { report, now } = incidentsOf(day, at);
    const incident = await report({ title: "No water on table 9" });
    const give = (name: string, seen: { userId: null; name: string; phone: null } | null) =>
      change({
        ...{ kind: "incident_give", recordId: incident.id, seen },
        body: { holder: { name, phone: null }, nextCheckAt: null },
      });
    const [first, second] = [give("The caterer", null), give("The hotel", null)];
    expect(await outcomes(PM, first, second)).toEqual(["applied", "clashed"]);
    expect((await written(second.id))?.stands).toBe("The caterer");
    const third = give("The hotel", { userId: null, name: "The caterer", phone: null });
    expect(await outcomes(PM, third)).toEqual(["applied"]);
    expect((await now(incident)).holder?.name).toBe("The hotel");
  });

  it("move a task and mark an arrival, at the time of it", async () => {
    const { suite } = day;
    const { projectId } = at;
    const ownerUserId = hospitality.userId;
    const made = await suite.call(PM, "post", "/tasks", {
      title: "Welcome",
      ownerUserId,
      projectId,
    });
    const { id: taskId } = made.body.data;
    const household = await day.household(projectId, { name: "Rao family" });
    const journey = await suite.prisma.travelSegment.create({
      data: {
        ...{ projectId, familyGroupId: household.id, direction: "arrival", mode: "flight" },
        travelDate: new Date(ago(0).slice(0, 10)),
      },
    });
    const moved = change({
      ...{ kind: "task_move", recordId: taskId, seen: "not_started" },
      body: { status: "completed" },
    });
    const here = change({ kind: "arrival_mark", recordId: journey.id, body: { isHere: true } });
    expect(await outcomes(hospitality.subject, moved, here)).toEqual(["applied", "applied"]);
    const task = await suite.prisma.task.findUniqueOrThrow({ where: { id: taskId } });
    expect([task.status, task.closedAt?.toISOString()]).toEqual(["completed", moved.happenedAt]);
    const now = await suite.prisma.travelSegment.findUniqueOrThrow({ where: { id: journey.id } });
    expect(now.arrivedAt?.toISOString()).toBe(here.happenedAt);

    // Under the name of another wedding the task is not there.
    const other = await day.dayWedding("Another", hospitality);
    const again = { ...moved, id: randomUUID(), projectId: other.projectId };
    expect(await outcomes(hospitality.subject, again)).toEqual(["refused"]);
    // Arrivals go when the guests are switched off; the day's own changes don't.
    await suite.call("local:admin", "put", "/admin/configurations/feature.flags", {
      value: { weddings: true, wedding_day: true },
    });
    const gone = { ...here, id: randomUUID(), body: { isHere: false } };
    expect(await outcomes(hospitality.subject, gone)).toEqual(["refused"]);
    await day.weddingDay(true);
  });

  it("need the permission of their own page, and a wedding that is theirs", async () => {
    const { id: recordId } = await cue("Dinner is served");
    const move = change({
      ...{ kind: "cue_move", recordId, seen: "pending" },
      body: { status: "in_progress", skipReason: null },
    });
    const { subject, userId } = day.rsvp;
    const [refusal] = await send(subject, move);
    expect(refusal).toMatchObject({ outcome: "refused", message: expect.any(String) });
    expect(await written(move.id)).toMatchObject({
      outcome: "refused",
      userId,
    });

    const stranger = await day.suite.staff("Stranger", "project_manager");
    const theirs = { ...move, id: randomUUID() };
    expect(await send(stranger.subject, theirs)).toMatchObject([
      { outcome: "refused", message: /no longer on this wedding/ },
    ]);
    expect(await written(theirs.id)).toBeNull();
    // Nor does somebody learn what became of another's by its id, or a family send any.
    expect(await outcomes(PM, move)).toEqual(["refused"]);
    const family = await day.suite.family("Rao", at.projectId);
    expect((await post(family.subject, [move])).status).toBeGreaterThanOrEqual(403);
    await day.weddingDay(false);
    expect((await post(PM, [move])).status).toBe(404);
    await day.weddingDay(true);
  });

  it("that can't be read are refused one by one, and a phone's clock is put right", async () => {
    const { id: recordId } = await check("Stage lit");
    const old = { id: randomUUID(), kind: "check_done", projectId: at.projectId };
    const pressed = ago(-50);
    const mark = change({
      ...{ kind: "check_mark", recordId, seen: "pending", happenedAt: pressed },
      body: { status: "done", blockedReason: null },
    });
    const res = await post(PM, [old, mark], ago(-60));
    expect(res.body.data.answers).toMatchObject([
      { outcome: "refused", message: /Update the app/ },
      { outcome: "applied" },
    ]);
    const { completedAt } = await checkNow(recordId);
    const minutesAgo = (Date.now() - (completedAt?.getTime() ?? 0)) / MINUTE_MS;
    expect(minutesAgo).toBeGreaterThan(9);
    expect(minutesAgo).toBeLessThan(11);
  });
});
