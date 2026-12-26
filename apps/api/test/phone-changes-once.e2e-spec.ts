import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf } from "./functions-suite.js";
import { incidentsOf } from "./incidents-suite.js";
import { ago, PM, startPhoneChanges, type PhoneChangesSuite } from "./phone-changes-suite.js";

/** A phone sends what it isn't sure of again, and says itself when something happened (AC-33.2, D-413). */
describe("changes from a phone, told twice or oddly (e2e)", () => {
  let phone: PhoneChangesSuite;

  beforeAll(async () => {
    phone = await startPhoneChanges("E2E-PhoneOnce");
  });
  afterAll(() => phone.day.suite.close());

  it("are made once, however many times at once they come", async () => {
    const { day, at, change, outcomes, check, checkNow } = phone;
    const { report, now } = incidentsOf(day, at);
    const incident = await report({ title: "The flowers are late" });
    const { id: recordId } = await check("Mics charged");
    const note = change({
      ...{ kind: "incident_note", recordId: incident.id },
      body: { text: "They are at the gate" },
    });
    const done = { status: "done", blockedReason: null } as const;
    const mark = change({ kind: "check_mark", recordId, seen: "pending", body: done });
    const sent = await Promise.all([1, 2, 3].map(() => outcomes(PM, note, mark)));
    expect(sent.flat()).not.toContain("clashed");
    expect(await outcomes(PM, note, mark)).toEqual(["applied", "applied"]);
    const said = (await now(incident)).lines.filter(({ text }) => text === "They are at the gate");
    expect(said).toHaveLength(1);
    expect((await checkNow(recordId)).version).toBe(2);
  });

  it("don't come before what they are of, and the history has the time that was told", async () => {
    const { day, at, hospitality, change, outcomes } = phone;
    const { suite } = day;
    const ownerUserId = hospitality.userId;
    const task = { title: "Garlands", ownerUserId, projectId: at.projectId };
    const { id: recordId, createdAt } = (await suite.call(PM, "post", "/tasks", task)).body.data;
    const moved = change({
      ...{ kind: "task_move", recordId, seen: "not_started", happenedAt: ago(7 * 24 * 60) },
      body: { status: "completed" },
    });
    expect(await outcomes(PM, moved)).toEqual(["applied"]);
    const { closedAt } = await suite.prisma.task.findUniqueOrThrow({ where: { id: recordId } });
    expect(closedAt?.toISOString()).toBe(createdAt);
    const last = (await auditsOf(suite, recordId)).at(-1);
    expect(last?.afterJson).toMatchObject({ status: "completed", happenedAt: createdAt });
  });

  it("report an incident though whoever was to see to it has left the wedding", async () => {
    const { day, at, change, outcomes } = phone;
    const { subject, userId } = await day.suite.staff("Left", "hospitality");
    const body = {
      functionId: null,
      category: "venue",
      severity: "low",
      description: null,
    } as const;
    const report = change({
      kind: "incident_report",
      body: { ...body, title: "A lamp is out", holder: { userId } },
    });
    expect(subject).not.toBe(PM);
    expect(await outcomes(PM, report)).toEqual(["applied"]);
    const { read } = incidentsOf(day, at);
    const told = (await read()).incidents.find(({ id }) => id === report.id);
    expect(told).toMatchObject({ status: "open", holder: null, reportedAt: report.happenedAt });
  });

  it("are not taken with somebody else's sign-in, and wait", async () => {
    const { day, hospitality, change, outcomes, written, cue } = phone;
    const { id: recordId } = await cue("Cake");
    const move = change({
      ...{ kind: "cue_move", recordId, seen: "pending" },
      body: { status: "in_progress", skipReason: null },
    });
    const madeBy = await day.suite.userId(PM);
    const sent = { sentAt: ago(0), madeBy, changes: [move] };
    const res = await day.suite.call(hospitality.subject, "post", "/day-phone/changes", sent);
    expect(res.body.data.answers).toEqual([{ id: move.id, outcome: "later", message: null }]);
    expect(await written(move.id)).toBeNull();
    expect(await outcomes(PM, move)).toEqual(["applied"]);
  });
});
