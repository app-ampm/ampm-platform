import type { CalendarEntry, ShiftCreateInput, WeddingRoster } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { messageOf } from "./functions-suite.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import { YEAR, type Login } from "./weddings-suite.js";

const PM = "local:pm";
const PAGE = "/roster";

/** Where somebody finds their own times besides the roster, and the roster on paper (TW-02, TW-72, D-410). */
describe("Everyone's times, on their calendar and on paper (e2e)", () => {
  let day: WeddingDaySuite;
  let creative: Login;
  let vendors: Login;

  beforeAll(async () => {
    day = await startWeddingDay("E2E-Times");
    creative = await day.suite.staff("cd", "creative");
    vendors = await day.suite.staff("vc", "vendor_coordinator");
  });
  afterAll(async () => day.suite.close());

  /** Puts Creative on the wedding from 16:00 to 01:00; the shift's id. */
  const add = async (projectId: string, extra: Partial<ShiftCreateInput>): Promise<string> => {
    const res = await day.on(PM, "post", projectId, `${PAGE}/shifts`, {
      userId: await day.suite.userId(creative.subject),
      functionId: null,
      role: "design",
      startsAt: `${YEAR}-11-21T10:30:00.000Z`,
      endsAt: `${YEAR}-11-21T19:30:00.000Z`,
      notes: null,
      ...extra,
    });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const { shifts } = res.body.data as WeddingRoster;
    const made = shifts.find(({ role }) => role === (extra.role ?? "design"));
    if (!made) throw new Error("no shift was added");
    return made.id;
  };
  const calendar = async (who: string, projectId: string): Promise<CalendarEntry[]> => {
    const path = `/projects-admin/calendar?from=${YEAR}-11-20&to=${YEAR}-11-22`;
    const { body } = await day.suite.call(who, "get", path);
    const entries = body.data.entries as CalendarEntry[];
    return entries.filter((row) => row.kind === "shift" && row.wedding.id === projectId);
  };

  it("puts somebody's own times on their calendar once they were sent, and nobody else's", async () => {
    const wedding = await day.dayWedding("E2E-Times Calendar", creative, vendors);
    const { projectId, functionId } = wedding;
    const atSangeet = await add(projectId, { functionId });
    const atDesk = await add(projectId, { role: "hospitality_desk" });
    expect(await calendar(creative.subject, projectId)).toEqual([]);
    expect((await day.on(PM, "post", projectId, `${PAGE}/sendings`, {})).status).toBe(201);
    const own = await calendar(creative.subject, projectId);
    const times = { day: `${YEAR}-11-21`, time: "16:00", until: "01:00", isMine: true };
    expect(own).toHaveLength(2);
    expect(own).toContainEqual(
      expect.objectContaining({ id: atSangeet, title: "Sangeet", ...times }),
    );
    const desk = { id: atDesk, title: "Hospitality desk", ...times };
    expect(own).toContainEqual(expect.objectContaining(desk));
    expect(await calendar(PM, projectId)).toEqual([]);
    expect(await calendar(vendors.subject, projectId)).toEqual([]);
    await day.weddingDay(false);
    expect(await calendar(creative.subject, projectId)).toEqual([]);
    await day.weddingDay(true);
  });

  it("goes on paper for whoever writes the roster, and for nobody else", async () => {
    const { projectId } = await day.dayWedding("E2E-Times Paper", creative);
    const print = (who: string) => day.on(who, "post", projectId, `${PAGE}/link`, {});
    expect(messageOf(await print(PM))).toBe("Nobody is on the roster yet");
    await add(projectId, {});
    const link = await print(PM);
    expect(link.status, JSON.stringify(link.body)).toBe(201);
    expect(link.body.data.url).toEqual(expect.any(String));
    expect((await print(creative.subject)).status).toBe(404);
  });
});
