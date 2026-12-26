import type { Cue, CueMoveInput, FunctionRunOfShow } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf } from "./functions-suite.js";
import { LONG_THERE } from "./phone-changes-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import { YEAR, type Login } from "./weddings-suite.js";

const PM = "local:pm";
const PAGE = "/run-of-show";

/** Where a moment is on the night, and who says so (permission-matrix §5.6 and §7, D-407). */
describe("The moves of a cue (e2e)", () => {
  let day: WeddingDaySuite;
  let vendors: Login;
  let hospitality: Login;
  let creative: Login;
  let rsvp: Login;
  let id: string;
  /** One that is nobody's, one that is Creative's, and one of a vendor's. */
  let cues: { readonly plain: Cue; readonly theirs: Cue; readonly vendor: Cue };

  const read = async (subject: string): Promise<FunctionRunOfShow> =>
    (await day.on(subject, "get", id, PAGE)).body.data.functions[0];
  const cueOf = async (cueId: string) =>
    ((await read(PM)).cues ?? []).find((cue) => cue.id === cueId);
  const move = async (who: string, cueId: string, body: Omit<CueMoveInput, "version">) => {
    const version = (await cueOf(cueId))?.version ?? 0;
    return day.on(who, "put", id, `${PAGE}/cues/${cueId}/status`, { version, ...body });
  };

  beforeAll(async () => {
    day = await startWeddingDay("E2E-Cue-moves");
    const { staff, userId } = day.suite;
    vendors = await staff("vc", "vendor_coordinator");
    hospitality = await staff("hl", "hospitality");
    creative = await staff("cd", "creative");
    rsvp = await staff("rg", "rsvp_team");
    const team = [vendors, hospitality, creative, rsvp];
    const wedding = await day.dayWedding("E2E-Cue-moves Asha", ...team);
    id = wedding.projectId;
    const vendorOptionId = await day.vendorOn(id, "Bass Theory");
    const caller = { userId: await userId(creative.subject) };
    for (const extra of [{}, { caller }, { vendorOptionId }]) {
      const res = await day.on(PM, "post", id, `${PAGE}/cues`, {
        functionId: wedding.functionId,
        title: "A moment",
        startsAt: `${YEAR}-11-21T14:00:00.000Z`,
        endsAt: null,
        notes: null,
        caller: null,
        vendorOptionId: null,
        ...extra,
      });
      expect(res.status, JSON.stringify(res.body)).toBe(201);
    }
    const [plain, theirs, vendor] = (await read(PM)).cues ?? [];
    if (!plain || !theirs || !vendor) throw new Error("the cues are not there");
    cues = { plain, theirs, vendor };
    // They were put in long before anything here happens to them.
    await day.suite.prisma.runOfShowItem.updateMany({ where: { projectId: id }, data: LONG_THERE });
  });
  afterAll(async () => day.suite.close());

  it("starts, ends and goes back, with the times it happened at", async () => {
    const { id: cueId } = cues.plain;
    const happenedAt = new Date(Date.now() - 5 * 60_000).toISOString();
    const started = await move(hospitality.subject, cueId, { status: "in_progress", happenedAt });
    expect(started.status, JSON.stringify(started.body)).toBe(200);
    expect(await cueOf(cueId)).toMatchObject({ status: "in_progress", startedAt: happenedAt });
    await move(hospitality.subject, cueId, { status: "done" });
    expect(await cueOf(cueId)).toMatchObject({
      status: "done",
      startedAt: happenedAt,
      endedAt: expect.any(String),
    });
    await move(PM, cueId, { status: "pending" });
    expect(await cueOf(cueId)).toMatchObject({ status: "pending", startedAt: null, endedAt: null });
    expect((await auditsOf(day.suite, cueId)).at(-1)).toMatchObject({
      beforeJson: { status: "done" },
      afterJson: { status: "pending" },
    });
  });

  it("is skipped only with a reason, and refuses a phone that saw an older version", async () => {
    const { id: cueId } = cues.plain;
    expect(faultsOf(await move(PM, cueId, { status: "skipped" }))).toHaveProperty("skipReason");
    const skipReason = "The singer is ill";
    await move(PM, cueId, { status: "skipped", skipReason });
    expect(await cueOf(cueId)).toMatchObject({ status: "skipped", skipReason });
    const path = `${PAGE}/cues/${cueId}/status`;
    const stale = await day.on(PM, "put", id, path, { status: "done", version: 1 });
    expect(stale.status).toBe(409);
    // The same thing said twice is no clash: a phone that sends again is answered.
    const again = { status: "skipped", skipReason, version: 1 };
    expect((await day.on(PM, "put", id, path, again)).status).toBe(200);
    await move(PM, cueId, { status: "pending" });
  });

  it("is for whoever calls it, whatever their role, and for nobody else who only reads", async () => {
    const done = { status: "done" } as const;
    expect((await move(creative.subject, cues.theirs.id, done)).status).toBe(200);
    expect(await cueOf(cues.theirs.id)).toMatchObject({ status: "done", startedAt: null });
    expect((await move(creative.subject, cues.plain.id, done)).status).toBe(403);
    expect((await move(rsvp.subject, cues.theirs.id, done)).status).toBe(403);
    expect((await move("local:fa", cues.plain.id, done)).status).toBe(404);
  });

  it("shows a Vendor Coordinator the cues of vendors, and no others", async () => {
    const { cues: seen } = await read(vendors.subject);
    expect(seen?.map((cue) => cue.id)).toEqual([cues.vendor.id]);
    const { subject } = vendors;
    expect((await move(subject, cues.vendor.id, { status: "in_progress" })).status).toBe(200);
    expect((await move(subject, cues.plain.id, { status: "done" })).status).toBe(404);
    const path = (cue: Cue) => `${PAGE}/cues/${cue.id}`;
    const change = (cue: Cue, body: object) => day.on(subject, "patch", id, path(cue), body);
    expect((await change(cues.vendor, { notes: "Load by the lawn gate" })).status).toBe(200);
    expect((await change(cues.plain, { notes: "Not theirs" })).status).toBe(404);
    expect(faultsOf(await change(cues.vendor, { vendorOptionId: null }))).toHaveProperty(
      "vendorOptionId",
    );
    // What they have no right to at all is not there for them, their own cue's removal included.
    expect((await day.on(subject, "delete", id, path(cues.vendor))).status).toBe(404);
  });

  it("is written by those who run the evening, and taken off by whoever runs the wedding", async () => {
    const { functionId } = await day.suite.prisma.runOfShowItem.findUniqueOrThrow({
      where: { id: cues.plain.id },
    });
    const shift = `${PAGE}/functions/${functionId}/shift`;
    const send = `${PAGE}/functions/${functionId}/versions`;
    for (const [{ subject }, refused] of [
      [creative, 403],
      [rsvp, 403],
      [vendors, 404],
    ] as const) {
      expect((await day.on(subject, "post", id, shift, { minutes: 5 })).status).toBe(refused);
      expect((await day.on(subject, "post", id, send, {})).status).toBe(refused);
    }
    const path = `${PAGE}/cues/${cues.plain.id}`;
    expect((await day.on(hospitality.subject, "delete", id, path)).status).toBe(403);
    expect((await day.on(PM, "delete", id, path)).status).toBe(200);
  });
});
