import type {
  CheckInList,
  Cue,
  Incident,
  WeddingArchiving,
  WeddingCheckIns,
  WeddingDepartures,
  WeddingProjectStaffView,
  WeddingRoster,
} from "@ampm/core";
import { addDays, endOfReading, indiaMoment } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LiveWeddings } from "../src/modules/projects/live-weddings.service.js";
import { FA, SA } from "./closing-suite.js";
import { incidentsOf } from "./incidents-suite.js";
import { ago } from "./phone-changes-suite.js";
import { PM, startWholeWedding, TODAY, type WholeWedding } from "./whole-wedding-suite.js";

/**
 * Flows 9, 10 and 12 from end to end (phase 4 slice 7c): a wedding is made ready, its two evenings are run, part of one
 * from a phone without a signal, and it is closed and put away. One wedding, one step after the other, each by whoever
 * would do it. Every person in it is invented.
 */
describe("A whole wedding, from its first check to its archive (e2e)", () => {
  let on: WholeWedding;
  let host: string;
  let vendors: string;
  let kapoors: Awaited<ReturnType<WholeWedding["bringKapoors"]>>;
  let optionId: string;
  let billId: string;

  const statusOf = async () => (await on.does<WeddingProjectStaffView>(PM, "get", "")).status;
  const inside = async () => {
    const { functions } = await on.does<WeddingCheckIns>(host, "get", "/check-ins");
    return functions.find((one) => one.function.id === on.sangeet);
  };

  beforeAll(async () => {
    on = await startWholeWedding("E2E-Whole");
    host = on.host.subject;
    vendors = on.vendors.subject;
    kapoors = await on.bringKapoors();
    optionId = await on.closing.day.vendorOn(on.id, "Bass Theory");
    billId = await on.signsBand(optionId);
  });
  afterAll(() => on.closing.day.suite.close());

  it("1. is not ready while a check is open, unless a Super Admin allows it", async () => {
    await on.does(PM, "post", "/readiness", {});
    expect(await on.refused(PM, "post", "/mark-ready", {})).toMatchObject([
      409,
      expect.any(String),
    ]);
    await on.finishChecksOf(on.mehendi);
    const [late] = (await on.checksOf(on.sangeet)).checks ?? [];
    if (!late) throw new Error("no checks");
    const path = `/readiness/checks/${late.id}/exception`;
    const until = new Date(Date.now() + 36 * 60 * 60_000).toISOString();
    const why = { reason: "The paper comes tomorrow", cover: "The hotel wrote that it is given" };
    await on.does(vendors, "post", path, { ...why, until, version: late.version });
    const asked = (await on.checksOf(on.sangeet)).checks?.find(({ id }) => id === late.id);
    const answer = { isAllowed: true, answer: "Fine until then", version: asked?.version };
    expect((await on.refused(PM, "put", `${path}/answer`, answer))[0]).toBe(403);
    await on.does(SA, "put", `${path}/answer`, answer);
    await on.finishChecksOf(on.sangeet);
    await on.does(PM, "post", "/mark-ready", {});
    expect(await statusOf()).toBe("ready");
  });

  it("2. the crew gets the evening and its times, and the family none of it", async () => {
    const at = (time: string) => indiaMoment(TODAY, time).toISOString();
    const moments = [
      { title: "Doors open", startsAt: at("19:30"), endsAt: at("20:15") },
      { title: "First dance", startsAt: at("20:30"), endsAt: null },
      { title: "Sparklers", startsAt: at("21:00"), endsAt: null },
      { title: "Lights off", startsAt: at("23:30"), endsAt: null },
    ];
    const rest = { functionId: on.sangeet, notes: null, caller: null, vendorOptionId: null };
    for (const moment of moments) {
      await on.does(PM, "post", "/run-of-show/cues", { ...rest, ...moment });
    }
    await on.does(PM, "post", `/run-of-show/functions/${on.sangeet}/versions`, {});
    expect((await on.eveningOf(on.sangeet, host)).sent).toMatchObject({ version: 1 });

    const { suite } = on.closing.day;
    for (const subject of [host, vendors]) {
      await on.does(PM, "post", "/roster/shifts", {
        ...{ userId: await suite.userId(subject), functionId: on.sangeet, role: "floater" },
        ...{ startsAt: at("18:00"), endsAt: at("23:45"), notes: null },
      });
    }
    await on.does(PM, "post", "/roster/sendings", {});
    const { shifts } = await on.does<WeddingRoster>(host, "get", "/roster");
    expect(shifts.length).toBeGreaterThan(0);
    const { items } = await on.familyReads<{ items: object[] }>("/functions");
    expect(items).toHaveLength(2);
    expect(JSON.stringify(items)).not.toMatch(/Sparklers|floater|paper comes/);
    await on.aDayAgo();
  });

  it("3. the guests get their room, and the first evening is run and over", async () => {
    const desk = { status: "checked_in", seen: "confirmed", number: "211" };
    await on.does(host, "put", `/rooms/${kapoors.roomId}/desk`, desk);
    await on.does(PM, "post", `/functions/${on.mehendi}/go-live`, {});
    expect(await statusOf()).toBe("live");
    // From here on AMPM's server takes no update, and its alerts are closer (D-431).
    expect(await on.closing.day.suite.app.get(LiveWeddings).isAny()).toBe(true);
    await on.does(PM, "post", `/functions/${on.mehendi}/finish`, {});
    expect(await statusOf()).toBe("live");
    expect((await on.refused(PM, "post", "/start-closing", {}))[1]).toMatch(/Sangeet/);
  });

  it("4. tonight is run cue by cue, with everybody who comes in counted", async () => {
    await on.does(PM, "post", `/functions/${on.sangeet}/go-live`, {});
    await on.cue(host, "Doors open", { status: "in_progress" });
    const list = await on.does<CheckInList>(host, "get", "/check-in-list");
    expect(JSON.stringify(list)).toContain("Rohan");
    const [rohan, meera, savitri] = kapoors.guestIds;
    const path = `/check-ins/${on.sangeet}`;
    await on.does(host, "put", path, { guestIds: [rohan, meera, savitri], isIn: true });
    await on.does(host, "put", path, { guestIds: [savitri], isIn: false });
    const now = await inside();
    expect(now?.expected).toHaveLength(3);
    // Savitri was marked by mistake and taken off again.
    expect(now?.inside).toHaveLength(2);
    await on.cue(host, "Doors open", { status: "done" });
    await on.cue(PM, "Sparklers", { status: "skipped", skipReason: "It rains" });
  });

  it("5. a phone without a signal keeps on, and what it did arrives once", async () => {
    const dance = (await on.eveningOf(on.sangeet)).cues?.find((cue) => cue.title === "First dance");
    const move = { kind: "cue_move", recordId: dance?.id } as const;
    const kept = [
      {
        ...move,
        seen: "pending",
        happenedAt: ago(9),
        body: { status: "in_progress", skipReason: null },
      },
      {
        ...move,
        seen: "in_progress",
        happenedAt: ago(4),
        body: { status: "done", skipReason: null },
      },
    ];
    // Meanwhile somebody with a signal had started it as well: what the server has wins, and it is written down.
    const sent = await on.phoneSends(host, ...kept);
    expect(sent.map(({ outcome }) => outcome)).toEqual(["applied", "applied"]);
    const late = {
      ...move,
      seen: "pending",
      happenedAt: ago(1),
      body: { status: "skipped", skipReason: "No time" },
    };
    expect((await on.phoneSends(vendors, late)).map(({ outcome }) => outcome)).toEqual(["refused"]);
    const after = (await on.eveningOf(on.sangeet)).cues?.find(({ id }) => id === dance?.id);
    expect(after).toMatchObject<Partial<Cue>>({ status: "done", startedAt: kept[0]?.happenedAt });
    const clashes = await on.does(PM, "get", "/phone-clashes");
    expect(JSON.stringify(clashes)).toContain("First dance");
  });

  it("6. what goes wrong goes up by itself, is fixed, and is closed with what fixed it", async () => {
    const { report, move, now, goUp, told } = incidentsOf(on.closing.day, {
      projectId: on.id,
      functionId: on.sangeet,
    });
    const dark: Incident = await report(
      { title: "Half the lawn is dark", severity: "critical" },
      host,
    );
    await goUp(60);
    expect((await now(dark)).status).toBe("escalated");
    expect(await told(SA, "incidents.went_up")).toBeGreaterThan(0);
    await move(PM, dark, "in_progress");
    expect((await move(PM, dark, "resolved")).status).toBe(400);
    const fixed = await move(PM, dark, "resolved", { text: "The second generator runs" });
    expect(fixed.status, JSON.stringify(fixed.body)).toBe(200);
    expect((await move(PM, dark, "closed")).status).toBe(200);
    expect(await on.familyReads("/incidents")).toEqual({ items: [] });
  });

  it("7. the last function is over, and closing begins", async () => {
    await on.cue(PM, "Lights off", { status: "done" });
    await on.does(PM, "post", `/functions/${on.sangeet}/finish`, {});
    await on.does(PM, "post", "/start-closing", {});
    expect(await statusOf()).toBe("closure");
  });

  it("8. nothing is ticked while its records are open, and everything once they are not", async () => {
    const { item, tick, find, clearFound, approveAccount } = on.closing;
    await find(on.id, "A gold earring");
    for (const key of [
      ...(["departures", "lost_and_found", "vendors_finished"] as const),
      ...(["vendors_paid", "final_account"] as const),
    ]) {
      expect((await item(on.id, key)).open, key).not.toBeNull();
      expect((await tick(PM, on.id, key)).status, key).toBe(409);
    }
    await clearFound(on.id);
    const out = { status: "checked_out", seen: "checked_in" };
    await on.does(host, "put", `/rooms/${kapoors.roomId}/desk`, out);
    const left = { guestIds: kapoors.guestIds, outcome: "left" };
    const { homes } = await on.does<WeddingDepartures>(host, "put", "/departures", left);
    expect(homes.flatMap(({ people }) => people.map(({ standing }) => standing))).toEqual([
      "left",
      "left",
      "left",
    ]);
    await on.bandPlayed(optionId);
    await on.does(PM, "post", `/vendors/${optionId}/finish`, {});
    const cost = { minor: 8_000_000, currency: "INR" };
    const transfer = { amount: cost, paidOn: TODAY, reference: "NEFT-9" };
    await on.does(FA, "post", `/bills/${billId}/payments`, transfer);
    await approveAccount(on.id);
    const gallery = { url: "https://photos.example.com/whole", note: null };
    await on.does(PM, "put", "/gallery", { gallery });
    await on.closing.settle(on.id);
    expect((await on.closing.list(PM, on.id)).settled).toBe(8);
  });

  it("9. it is closed, and the family reads it, says how it was, and changes nothing", async () => {
    const { call } = on.closing.day.suite;
    const their = `/projects/weddings/${on.id}`;
    await on.does(PM, "post", "/close", {});
    expect(await statusOf()).toBe("closed");
    const detail = await on.familyReads<{ status: string; readUntil: string }>("");
    expect(detail).toMatchObject({ status: "closed", readUntil: expect.any(String) });
    expect(await on.familyReads("/afterwards")).toMatchObject({ isAsked: true, gallery: {} });
    const said = { rating: 5, keepDoing: "All of it", mayQuote: true };
    expect((await call(on.family.subject, "post", `${their}/feedback`, said)).status).toBe(201);
    expect(await on.familyReads("/closing-statement")).toEqual({ isReady: true });
    for (const path of ["/functions", "/guests", "/vendors", "/payments", "/files"]) {
      expect(await on.familyStatus(path), path).toBe(200);
    }
    for (const path of [
      "/run-of-show",
      "/roster",
      "/check-ins",
      "/final-account",
      "/closing-list",
    ]) {
      expect(await on.familyStatus(path), path).toBe(404);
    }
    // The team reads it as before, and nothing of it changes any more.
    expect((await on.refused(PM, "post", "/readiness", {}))[0]).toBe(409);
    expect(
      (
        await on.refused(host, "put", `/check-ins/${on.sangeet}`, {
          guestIds: kapoors.guestIds,
          isIn: true,
        })
      )[0],
    ).toBe(409);
    expect(
      await on.closing.day.suite.prisma.functionCheckIn.count({ where: { projectId: on.id } }),
    ).toBe(3);
  });

  it("10. once their time is over it is archived on a Super Admin's yes, and all of it is still there", async () => {
    const { prisma } = on.closing.day.suite;
    const over = { closedAt: new Date(Date.now() - 95 * 24 * 60 * 60_000) };
    await prisma.weddingProject.update({
      where: { id: on.id },
      data: { ...over, clientAccessUntil: endOfReading(addDays(TODAY, -1)) },
    });
    expect(await on.familyStatus("")).toBe(404);
    await on.does(PM, "post", "/archiving/ask", {});
    expect((await on.refused(PM, "post", "/archiving/approve", {}))[0]).toBe(403);
    await on.does(SA, "post", "/archiving/approve", {});
    expect((await on.does<WeddingArchiving>(PM, "get", "/archiving")).archived).not.toBeNull();
    const kept = { where: { projectId: on.id } };
    expect(await prisma.guest.count(kept)).toBe(3);
    expect(await prisma.incident.count(kept)).toBe(1);
    expect(await prisma.runOfShowItem.count(kept)).toBe(4);
    expect(await prisma.projectFinalAccount.count(kept)).toBe(1);
    expect((await on.does<{ items: object[] }>(FA, "get", "/functions")).items).toHaveLength(2);
  });
});
