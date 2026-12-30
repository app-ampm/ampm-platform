import { randomUUID } from "node:crypto";

import { PHONE_CLASHES_EACH, type PhoneClash } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf } from "./functions-suite.js";
import { incidentsOf } from "./incidents-suite.js";
import {
  ago,
  MINUTE_MS,
  PM,
  startPhoneChanges,
  type PhoneChangesSuite,
} from "./phone-changes-suite.js";

const DONE = { status: "done", skipReason: null } as const;

/** What the team's phones sent that wasn't taken, for whoever runs the wedding (AC-33.3, D-415). */
describe("updates from phones that weren't taken (e2e)", () => {
  let phone: PhoneChangesSuite;
  const list = async (subject = PM): Promise<PhoneClash[]> => {
    const res = await phone.day.on(subject, "get", phone.at.projectId, "/phone-clashes");
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data.clashes;
  };
  const look = (subject: string, id: string, projectId = phone.at.projectId) =>
    phone.day.on(subject, "post", projectId, `/phone-clashes/${id}/looked`);
  /** Hospitality marks a moment as done that was skipped meanwhile. */
  const clash = async (title: string) => {
    const { hospitality, change, outcomes, does, cue } = phone;
    const { id: recordId, version } = await cue(title);
    const skipped = { status: "skipped", skipReason: "They are late", version };
    await does("put", `/run-of-show/cues/${recordId}/status`, skipped);
    const mine = change({ kind: "cue_move", recordId, seen: "pending", body: DONE });
    expect(await outcomes(hospitality.subject, mine)).toEqual(["clashed"]);
    return mine;
  };

  beforeAll(async () => {
    phone = await startPhoneChanges("E2E-PhoneClashes");
  });
  afterAll(() => phone.day.suite.close());

  it("say what was done, by whom and when, and what stands", async () => {
    const mine = await clash("Entry of the couple");
    const [first] = await list();
    expect(first).toMatchObject({
      ...{ id: mine.id, outcome: "clashed", of: "Entry of the couple", stands: "skipped" },
      ...{
        madeBy: { id: phone.hospitality.userId, name: expect.stringMatching(/Hanna$/) },
        happenedAt: mine.happenedAt,
      },
      ...{ change: mine, message: expect.stringMatching(/theirs stands/) },
    });
    expect(await list("local:admin")).toHaveLength(1);
  });

  it("are there where the change couldn't be made, and not where it was", async () => {
    const { change, outcomes, day, at } = phone;
    const { report } = incidentsOf(day, at);
    const { id: recordId } = await report({ title: "A van is late", holder: null });
    const move = { kind: "incident_move", recordId, seen: "open" } as const;
    const isOnIt = { status: "in_progress", text: null } as const;
    const mine = change({ ...move, body: isOnIt });
    const note = change({ kind: "incident_note", recordId, body: { text: "At the gate" } });
    expect(await outcomes(PM, mine, note)).toEqual(["refused", "applied"]);
    const all = await list();
    expect(all.find(({ id }) => id === mine.id)).toMatchObject({
      ...{ outcome: "refused", of: "A van is late", stands: null },
    });
    expect(all.some(({ id }) => id === note.id)).toBe(false);
  });

  it("go once somebody has looked, whoever was first", async () => {
    const mine = await clash("Cake");
    const now = await look(PM, mine.id);
    expect(now.status).toBe(200);
    const left: PhoneClash[] = now.body.data.clashes;
    expect(left.some(({ id }) => id === mine.id)).toBe(false);
    const { suite } = phone.day;
    const row = await suite.prisma.phoneChange.findUniqueOrThrow({ where: { id: mine.id } });
    expect(row.lookedBy).toBe(await suite.userId(PM));
    // Nobody reads its words after that, so they are not kept.
    expect(row.request).toBeNull();
    expect((await look("local:admin", mine.id)).status).toBe(200);
    expect(await phone.written(mine.id)).toEqual(row);
    expect((await auditsOf(suite, mine.id)).map(({ action }) => action)).toEqual(["update"]);
  });

  it("say nothing of guests while guests are switched off", async () => {
    const { day, at } = phone;
    const { prisma, userId } = day.suite;
    const [id, happenedAt] = [randomUUID(), new Date()];
    const body = { isHere: true };
    const request = { id, kind: "arrival_mark", projectId: at.projectId, recordId: id, body };
    await prisma.phoneChange.create({
      data: {
        ...{ id, projectId: at.projectId, userId: await userId(PM), kind: "arrival_mark" },
        ...{ recordId: id, happenedAt, outcome: "refused", message: "It is gone" },
        request: { ...request, happenedAt: happenedAt.toISOString(), seen: false },
      },
    });
    const has = async () => (await list()).some((each) => each.id === id);
    expect(await has()).toBe(true);
    const flags = (guests: boolean) =>
      day.suite.call("local:admin", "put", "/admin/configurations/feature.flags", {
        value: { weddings: true, guests, wedding_day: true },
      });
    expect((await flags(false)).status).toBe(200);
    expect(await has()).toBe(false);
    expect((await look(PM, id)).status).toBe(404);
    await flags(true);
    expect((await look(PM, id)).status).toBe(200);
  });

  it("come up by when AMPM heard of them, whatever a phone's clock says, and those of one person end somewhere", async () => {
    const { day, hospitality, change, send } = phone;
    const at = await day.dayWedding("Many", hospitality);
    const listed = async (): Promise<PhoneClash[]> => {
      const res = await day.on(PM, "get", at.projectId, "/phone-clashes");
      expect(res.status, JSON.stringify(res.body)).toBe(200);
      return res.body.data.clashes;
    };
    // Of an incident that isn't there.
    const gone = (happenedAt: string) =>
      change(
        { kind: "incident_note", recordId: randomUUID(), body: { text: "x" }, happenedAt },
        at.projectId,
      );
    const late = gone("9999-01-01T00:00:00.000Z");
    const madeBy = await day.suite.userId(hospitality.subject);
    const sent = { sentAt: "2020-01-01T00:00:00.000Z", madeBy, changes: [late] };
    const res = await day.suite.call(hospitality.subject, "post", "/day-phone/changes", sent);
    expect(res.body.data.answers).toMatchObject([{ id: late.id, outcome: "refused" }]);
    const [first] = await listed();
    expect(first).toMatchObject({ id: late.id, happenedAt: expect.stringMatching(/^20\d\d-/) });
    const heard = Date.parse(first?.heardAt ?? "") - Date.parse(first?.happenedAt ?? "");
    expect(Math.abs(heard)).toBeLessThan(MINUTE_MS);

    const real = gone(ago(20));
    await send(PM, real);
    for (let list = 0; list < 5; list += 1) {
      const many = Array.from({ length: 20 }, () => gone("9999-01-01T00:00:00.000Z"));
      const answers = await send(hospitality.subject, ...many);
      expect(new Set(answers.map(({ outcome }) => outcome))).toEqual(new Set(["refused"]));
    }
    const all = await listed();
    expect(all.filter((each) => each.madeBy.id === hospitality.userId)).toHaveLength(
      PHONE_CLASHES_EACH,
    );
    expect(all.some(({ id }) => id === real.id)).toBe(true);
  });

  it("put what somebody else was faster with before what couldn't be done", async () => {
    const mine = await clash("The band");
    const { change, send, hospitality } = phone;
    const note = { kind: "incident_note", recordId: randomUUID(), body: { text: "x" } } as const;
    await send(hospitality.subject, change(note));
    const outcomes = (await list()).map(({ outcome }) => outcome);
    expect(outcomes).toEqual([...outcomes].sort());
    expect((await list())[0]).toMatchObject({ id: mine.id });
  });

  it("are for whoever runs the wedding, and of that wedding alone", async () => {
    const { day, at, hospitality, does } = phone;
    const mine = await clash("Dhol at the gate");
    const forAll = [hospitality.subject, "local:cd", "local:fa"];
    for (const subject of forAll) {
      const res = await day.on(subject, "get", at.projectId, "/phone-clashes");
      expect([403, 404], subject).toContain(res.status);
      expect([403, 404], subject).toContain((await look(subject, mine.id)).status);
    }
    const client = await day.on("local:client", "get", at.projectId, "/phone-clashes");
    expect(client.status).toBe(404);
    const other = await day.dayWedding("Another");
    expect((await look(PM, mine.id, other.projectId)).status).toBe(404);
    expect((await look(PM, randomUUID())).status).toBe(404);
    expect(await phone.written(mine.id)).toMatchObject({ lookedAt: null });
    await day.weddingDay(false);
    expect((await day.on(PM, "get", at.projectId, "/phone-clashes")).status).toBe(404);
    await day.weddingDay(true);
    await does("get", "/phone-clashes");
  });
});
