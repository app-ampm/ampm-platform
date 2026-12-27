import { randomUUID } from "node:crypto";

import type { Incident } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { incidentsOf } from "./incidents-suite.js";
import {
  ago,
  LONG_THERE,
  MINUTE_MS,
  PM,
  startPhoneChanges,
  type PhoneChangesSuite,
} from "./phone-changes-suite.js";

/** What somebody did on a phone without a signal, once it reaches AMPM (AC-33.2, AC-33.3, D-413). */
describe("changes a phone made without a signal (e2e)", () => {
  let phone: PhoneChangesSuite;

  beforeAll(async () => {
    phone = await startPhoneChanges("E2E-PhoneChanges");
  });
  afterAll(() => phone.day.suite.close());

  it("are made in their order, each at the time it really happened", async () => {
    const { day, at, change, outcomes, written, cue } = phone;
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
    const { day, change, send, written, does, cue } = phone;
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

  it("say that somebody was there, by themselves and by whoever writes the roster (D-421)", async () => {
    const { day, at, change, outcomes, written, hospitality } = phone;
    const shift = await day.suite.prisma.staffAssignment.create({
      data: {
        ...{ ...at, userId: hospitality.userId, onSiteRole: "guests", status: "confirmed" },
        shiftStart: new Date(ago(60)),
        shiftEnd: new Date(ago(-60)),
        createdBy: await day.suite.userId(PM),
        ...LONG_THERE,
      },
    });
    const move = { kind: "shift_move", recordId: shift.id, seen: "confirmed" } as const;
    const here = change({ ...move, body: { status: "on_duty" } });
    expect(await outcomes(hospitality.subject, here)).toEqual(["applied"]);
    const now = () =>
      day.suite.prisma.staffAssignment.findUniqueOrThrow({ where: { id: shift.id } });
    expect(await now()).toMatchObject({ status: "on_duty", version: 2 });
    expect((await now()).onDutyAt?.toISOString()).toBe(here.happenedAt);
    // The Project Manager's tablet said the same a little later; and nobody else may say it at all.
    const same = change({ ...move, body: { status: "on_duty" } });
    expect(await outcomes(PM, same)).toEqual(["applied"]);
    const gone = change({ ...move, seen: "confirmed", body: { status: "cancelled" } });
    expect(await outcomes(PM, gone)).toEqual(["clashed"]);
    expect(await written(gone.id)).toMatchObject({ stands: "on_duty", recordId: shift.id });
  });

  it("move the evening on by five minutes once, though two phones say so (D-420)", async () => {
    const { day, at, change, outcomes, written, cue } = phone;
    const speech = await cue("Speeches");
    const song = await cue("First song");
    const { functionId } = at;
    const late = (seen: Date) =>
      change({
        ...{ kind: "cues_shift", recordId: speech.id, seen: seen.toISOString() },
        body: { functionId, minutes: 5 },
      });
    const mine = late(speech.plannedStart);
    const theirs = late(speech.plannedStart);
    expect(await outcomes(PM, mine, theirs)).toEqual(["applied", "clashed"]);
    const startOf = async (id: string) =>
      (await day.suite.prisma.runOfShowItem.findUniqueOrThrow({ where: { id } })).plannedStart;
    const after = (start: Date) => new Date(start.getTime() + 5 * MINUTE_MS);
    expect(await startOf(speech.id)).toEqual(after(speech.plannedStart));
    expect(await startOf(song.id)).toEqual(after(song.plannedStart));
    expect(await written(theirs.id)).toMatchObject({
      ...{ outcome: "clashed", stands: after(speech.plannedStart).toISOString() },
    });
    // Whoever only calls moments doesn't move the evening's times.
    const vendors = await day.suite.staff("Vik", "vendor_coordinator", at.projectId);
    expect(await outcomes(vendors.subject, late(after(speech.plannedStart)))).toEqual(["refused"]);
  });

  it("hold where the record still stands as the phone saw it, whatever else was changed", async () => {
    const { change, outcomes, does, check, checkNow } = phone;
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

  it("AC-13.5: make the function ready when the last of its checks is done on a phone", async () => {
    const { day, at, change, outcomes, check } = phone;
    const readiness = async () => {
      const where = { id: at.functionId };
      return (await day.suite.prisma.weddingFunction.findUniqueOrThrow({ where })).readinessStatus;
    };
    await day.finishChecks(at.projectId);
    const { id: recordId } = await check("Lights tested");
    expect(await readiness()).not.toBe("ready");
    const done = { status: "done", blockedReason: null } as const;
    const mark = change({ kind: "check_mark", recordId, seen: "pending", body: done });
    expect(await outcomes(PM, mark)).toEqual(["applied"]);
    expect(await readiness()).toBe("ready");
  });

  it("keep the words of an incident that somebody else fixed first", async () => {
    const { day, at, change, outcomes } = phone;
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
    const { day, at, change, outcomes, written } = phone;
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
    const { day, at, hospitality, change, outcomes } = phone;
    const { suite } = day;
    const { projectId } = at;
    const ownerUserId = hospitality.userId;
    const made = await suite.call(PM, "post", "/tasks", {
      title: "Welcome",
      ownerUserId,
      projectId,
    });
    const { id: taskId } = made.body.data;
    await suite.prisma.task.update({ where: { id: taskId }, data: LONG_THERE });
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
    const { day, at, change, post, send, outcomes, written, cue } = phone;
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
    const { at, change, post, check, checkNow } = phone;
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
