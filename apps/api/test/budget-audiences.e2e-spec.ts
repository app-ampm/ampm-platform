import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { FA, HT, inr, PM, SA, startBudget, type BudgetSuite } from "./budget-suite.js";
import type { Login } from "./weddings-suite.js";

/** Figures and words that stand nowhere else, so finding one in an answer means it leaked. */
const HOTEL_COST = 61_234_500;
const VENDOR_COST = 23_456_700;
const NOTE = "Zebra discount agreed by phone";

/**
 * One budget, three answers (AC-36.1): every route that reads it, asked by everyone who has a login. What a
 * reader may not know is not in the answer at all, whichever way they ask.
 */
describe("Who reads what of a wedding's budget (e2e)", () => {
  let budget: BudgetSuite;
  let id: string;
  let hotelLine: string;
  let vendorLine: string;
  let kiara: Login;
  let stranger: Login;
  const people: Record<string, string> = { SA, FA, PM, HT };

  beforeAll(async () => {
    budget = await startBudget("E2E-BudgetWho");
    const { suite } = budget;
    id = await suite.wedding("Whole");
    const elsewhere = await suite.wedding("Elsewhere");
    kiara = await suite.approver("who-k", id);
    stranger = await suite.family("who-s", elsewhere);
    const onTeam = [
      ["CD", "creative"],
      ["HL", "hospitality"],
      ["VC", "vendor_coordinator"],
      ["RG", "rsvp_team"],
      ["SM", "sales"],
    ] as const;
    for (const [role, key] of onTeam) {
      people[role] = (await suite.staff(`who-${role}`.toLowerCase(), key, id)).subject;
    }
    people["other VC"] = (await suite.staff("who-ovc", "vendor_coordinator", elsewhere)).subject;
    const shared = { internalNotes: NOTE, estimate: inr(90_000_000) };
    const rooms = { ...shared, title: "Rooms", side: "hotel", cost: inr(HOTEL_COST) };
    const band = { ...shared, title: "Band", side: "vendor", cost: inr(VENDOR_COST) };
    const [hotel, vendor] = [await budget.add(id, rooms), await budget.add(id, band)];
    [hotelLine, vendorLine] = [hotel.id, vendor.id];
    await budget.settle(id, hotel, kiara);
    await budget.settle(id, vendor, kiara);
  });
  afterAll(async () => budget.suite.close());

  const read = (role: string, path = "") => budget.at(people[role] ?? role, "get", id, path);
  const titles = (body: { data: { lines: { title: string }[] } }) =>
    body.data.lines.map(({ title }) => title).sort();

  it.each([
    ["SA", ["Band", "Rooms"]],
    ["FA", ["Band", "Rooms"]],
    ["PM", ["Band", "Rooms"]],
    ["CD", ["Band", "Rooms"]],
    ["HL", ["Band", "Rooms"]],
    ["HT", ["Rooms"]],
    ["VC", ["Band"]],
  ])("AC-36.1: the budget itself tells %s nothing of a cost", async (role, seen) => {
    const { status, body } = await read(role);
    expect(status).toBe(200);
    expect(titles(body)).toEqual(seen);
    const said = JSON.stringify(body);
    for (const kept of ["cost", "margin", String(HOTEL_COST), String(VENDOR_COST)]) {
      expect(said).not.toContain(kept);
    }
  });

  it.each([
    ["SA", 200, 200, 200],
    ["FA", 200, 200, 200],
    ["PM", 200, 200, 200],
    ["HT", 200, 200, 404],
    ["VC", 200, 404, 200],
    // They read the lines, so they are told no; the others are told nothing is there.
    ["CD", 403, 403, 403],
    ["HL", 403, 403, 403],
    ["RG", 404, 404, 404],
    ["SM", 404, 404, 404],
    ["other VC", 404, 404, 404],
  ])("AC-36.1: answers %s about the costs with %i, %i and %i", async (role, all, one, other) => {
    const answers = [
      await read(role, "/costs"),
      await read(role, `/lines/${hotelLine}/costs`),
      await read(role, `/lines/${vendorLine}/costs`),
    ];
    expect(answers.map(({ status }) => status)).toEqual([all, one, other]);
    for (const { status, body } of answers) {
      if (status !== 200) expect(JSON.stringify(body)).not.toContain("margin");
    }
  });

  it("AC-07.2: gives the margin of the whole budget only to those who read the whole of it", async () => {
    for (const role of ["SA", "FA", "PM"]) {
      const { total } = (await read(role, "/costs")).body.data.costs;
      expect(total.cost, role).toEqual(inr(HOTEL_COST + VENDOR_COST));
      expect(total.marginPercent, role).toBe(52.9);
    }
    for (const [role, theirs, others] of [
      ["HT", HOTEL_COST, VENDOR_COST],
      ["VC", VENDOR_COST, HOTEL_COST],
    ] as const) {
      const { body } = await read(role, "/costs");
      expect(body.data.costs, role).toBeNull();
      expect(JSON.stringify(body), role).toContain(String(theirs));
      expect(JSON.stringify(body), role).not.toContain(String(others));
    }
  });

  it("AC-36.1: gives the family their lines, in no answer a cost, a note or who supplies them", async () => {
    const { call } = budget.suite;
    const theirs = await call(kiara.subject, "get", `/projects/weddings/${id}/budget`);
    const { waitingApprovalId: _, ...line } = theirs.body.data.lines[0];
    expect(Object.keys(line).sort()).toEqual([
      "approved",
      "category",
      "description",
      "estimate",
      "function",
      "id",
      "status",
      "title",
    ]);
    const answers = [theirs, await call(kiara.subject, "get", "/approvals")];
    for (const { status, body } of answers) {
      expect(status).toBe(200);
      const said = JSON.stringify(body);
      for (const kept of [NOTE, String(HOTEL_COST), String(VENDOR_COST), "margin", '"side"']) {
        expect(said).not.toContain(kept);
      }
    }
  });

  it("is not there for a family of another wedding, nor its team's routes for any family", async () => {
    const { call } = budget.suite;
    const own = `/projects/weddings/${id}/budget`;
    expect((await call(stranger.subject, "get", own)).status).toBe(404);
    for (const path of ["", "/costs", `/lines/${hotelLine}`, `/lines/${hotelLine}/costs`]) {
      expect((await read(kiara.subject, path)).status, path).toBe(404);
    }
    const ask = { lineIds: [hotelLine] };
    expect((await budget.at(kiara.subject, "post", id, "/approvals", ask)).status).toBe(404);
  });

  it("is not there at all while the wedding workspace is off", async () => {
    await budget.suite.switchTo(false);
    try {
      expect((await read("SA")).status).toBe(404);
      expect((await budget.suite.call(SA, "get", "/projects-admin/budget-categories")).status).toBe(
        404,
      );
      const own = `/projects/weddings/${id}/budget`;
      expect((await budget.suite.call(kiara.subject, "get", own)).status).toBe(404);
    } finally {
      await budget.suite.switchTo(true);
    }
  });
});
