import type { FunctionGivenNumbers, GiveNumbersRequest, Household } from "@ampm/core";
import { platesSince } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { readWorkbook } from "../src/common/workbook/testing/read-workbook.js";
import { NOBODY } from "./functions-suite.js";
import { PM, SA, startMenus, type MenusSuite } from "./menus-suite.js";
import { WEDDINGS } from "./weddings-suite.js";

/** The numbers the hotel was given (TW-35, AC-09.6, AC-11.1, D-381): fixed as they were given, the difference beside them. */
describe("The numbers a hotel was given (e2e)", () => {
  let menus: MenusSuite;
  let id: string;
  let reception: string;
  let home: Household;

  const numbers = (projectId: string, subject = PM, path = "") =>
    menus.suite.call(subject, "get", `${WEDDINGS}/${projectId}/given-numbers${path}`);
  const give = (projectId: string, body: object, subject = PM) =>
    menus.suite.call(subject, "post", `${WEDDINGS}/${projectId}/given-numbers`, body);
  const of = async (projectId: string, functionId: string): Promise<FunctionGivenNumbers> => {
    const { functions } = await menus.ok(numbers(projectId));
    return functions.find((each: FunctionGivenNumbers) => each.id === functionId);
  };
  /** What the team tells the hotel, unless a test says something else. */
  const told = (functionId: string, extra: Partial<GiveNumbersRequest> = {}) => ({
    functionId,
    givenTo: "The hotel, banquets",
    diets: [
      { diet: "veg", guests: 3 },
      { diet: "jain", guests: 1 },
    ],
    children: 1,
    infants: 0,
    after: null,
    ...extra,
  });
  const says = (guestId: string, functionId: string, status: string) =>
    menus.guests.on(menus.guests.rsvp.subject, "post", id, `/households/${home.id}/replies`, {
      channel: "phone",
      answers: [{ guestId, functionId, status }],
    });

  beforeAll(async () => {
    menus = await startMenus("E2E-GivenNumbers");
    const { guests } = menus;
    id = await menus.wedding("Given");
    reception = (await guests.add(id, { name: "Reception" })).id;
    home = await guests.household(id, {
      guests: [
        { firstName: "Asha", dietaryPreference: "jain" },
        { firstName: "Bela", dietaryPreference: "veg" },
        { firstName: "Chirag", dietaryPreference: "veg", ageBand: "child" },
        { firstName: "Dev", dietaryPreference: "veg" },
      ],
    });
    for (const guest of home.guests) await guests.answer(id, guest.id, reception, "attending");
  });
  afterAll(async () => menus.suite.close());

  it("AC-09.6, AC-11.1: stay as they were given when guests answer again, with the difference to be seen", async () => {
    const before = await of(id, reception);
    expect(before).toMatchObject({ isOff: false, given: [], now: { guests: 4, children: 1 } });
    // The family's yes to the menu moves no number either.
    const k = await menus.approver("given-k", id);
    const menu = await menus.shown(id, reception);
    const { functions } = await menus.ok(give(id, told(reception)));
    expect(functions).toHaveLength(1);
    const approvalId = menu.versions[0]?.approvalId ?? null;
    await menus.ok(menus.answer(k, approvalId, { decision: "approved" }));

    const [asha, bela] = home.guests.map((guest) => guest.id) as [string, string];
    expect((await says(asha, reception, "not_attending")).status).toBe(201);
    expect((await says(bela, reception, "not_attending")).status).toBe(201);
    const after = await of(id, reception);
    const [last] = after.given;
    if (!last) throw new Error("the numbers are gone");
    expect(last).toMatchObject({
      givenTo: "The hotel, banquets",
      givenBy: { name: expect.any(String) },
      plates: { guests: 4, children: 1, infants: 0 },
    });
    expect(last.plates).toEqual(before.now);
    expect(after.now.guests).toBe(2);
    expect(platesSince(last.plates, after.now)).toEqual([
      { of: "guests", by: -2 },
      { of: { diet: "veg" }, by: -1 },
      { of: { diet: "jain" }, by: -1 },
    ]);
  });

  it("new ones follow the last that were seen, and the ones before are kept", async () => {
    const { given } = await of(id, reception);
    const [first] = given;
    const two = { diets: [{ diet: "veg" as const, guests: 2 }] };
    expect((await give(id, told(reception, two))).status).toBe(409);
    expect((await give(id, told(reception, { ...two, after: NOBODY }))).status).toBe(409);
    await menus.ok(give(id, told(reception, { ...two, after: first?.id ?? null })));
    const plates = (await of(id, reception)).given.map((each) => each.plates.guests);
    expect(plates).toEqual([2, 4]);
    // The same press sent twice gives them once.
    expect((await give(id, told(reception, { ...two, after: first?.id ?? null }))).status).toBe(
      409,
    );
    expect((await of(id, reception)).given).toHaveLength(2);
  });

  it("refuses numbers that don’t add up, and functions that aren’t the wedding’s", async () => {
    const paths = async (body: object) => {
      const { status, body: said } = await give(id, body);
      return [status, said.error.details.map(({ path }: { path: string }) => path)];
    };
    const elsewhere = await menus.guests.add(await menus.wedding("Elsewhere"));
    expect(await paths(told(elsewhere.id))).toEqual([400, ["functionId"]]);
    expect(await paths(told(NOBODY))).toEqual([400, ["functionId"]]);
    expect(await paths(told(reception, { children: 5 }))).toEqual([400, ["children"]]);
    expect(await paths(told(reception, { givenTo: " " }))).toEqual([400, ["givenTo"]]);
    const twice = [
      { diet: "veg" as const, guests: 1 },
      { diet: "veg" as const, guests: 2 },
    ];
    expect(await paths(told(reception, { diets: twice }))).toEqual([400, ["diets"]]);
    const below = [{ diet: null, guests: -1 }];
    expect((await give(id, told(reception, { diets: below }))).status).toBe(400);
  });

  it("a function that is called off stays with what the hotel was told, and takes zero alone", async () => {
    const { prisma } = menus.suite;
    const { id: brunch } = await menus.guests.add(id, { name: "Brunch" });
    const { id: tea } = await menus.guests.add(id, { name: "Tea" });
    await menus.ok(give(id, told(brunch)));
    await prisma.weddingFunction.updateMany({
      where: { id: { in: [brunch, tea] } },
      data: { status: "cancelled", cancelledAt: new Date() },
    });
    const off = await of(id, brunch);
    expect(off).toMatchObject({ name: "Brunch", isOff: true, now: { guests: 0, diets: [] } });
    // Nobody was told of the tea, so there is nothing to take back.
    expect(await of(id, tea)).toBeUndefined();
    expect((await give(id, told(tea, { diets: [], children: 0 }))).status).toBe(400);

    const after = off.given[0]?.id ?? null;
    expect((await give(id, told(brunch, { after }))).status).toBe(409);
    await menus.ok(give(id, told(brunch, { after, diets: [], children: 0 })));
    expect((await of(id, brunch)).given.map(({ plates }) => plates.guests)).toEqual([0, 4]);
  });

  it("makes a file of what was given last, with no guest in it", async () => {
    const other = await menus.wedding("No numbers");
    expect((await numbers(other, PM, "/file")).status).toBe(409);
    const { fileName, workbook, rowCount } = await menus.ok(numbers(id, PM, "/file"));
    expect(fileName).toMatch(/^ampm-\d{4}-\d+-numbers-\d{4}-\d\d-\d\d\.xlsx$/);
    expect(rowCount).toBe(2);
    const [sheet] = await readWorkbook(Buffer.from(workbook, "base64"));
    expect(sheet?.columns).toEqual([
      ...["Wedding", "Day", "Time", "Function", "Guests"],
      // A food nobody eats has no column, but for the three every hotel asks for.
      ...["Vegetarian, not Jain or vegan", "Non-vegetarian", "Jain"],
      ...["Children, among the guests", "Infants, among the guests"],
      ...["Given on", "Given to", "Guests before"],
    ]);
    const rows = Object.fromEntries((sheet?.rows ?? []).map((row) => [row["Function"], row]));
    expect(rows["Reception"]).toMatchObject({
      Guests: "2",
      "Vegetarian, not Jain or vegan": "2",
      Jain: "0",
      "Given to": "The hotel, banquets",
      "Guests before": "4",
    });
    expect(rows["Brunch (called off)"]).toMatchObject({ Guests: "0", "Guests before": "4" });
    expect(JSON.stringify(sheet)).not.toMatch(/Asha|Bela|Chirag/);
    const { prisma } = menus.suite;
    const taken = { projectId: id, action: "export", entityType: "wedding_project" } as const;
    expect(await prisma.auditEvent.count({ where: taken })).toBe(1);
    const gave = { projectId: id, action: "create", entityType: "menu_headcount" } as const;
    expect(await prisma.auditEvent.count({ where: gave })).toBe(4);
  });

  it("the Project Manager and the Super Admin give them, the wedding’s team reads, and nobody else finds them", async () => {
    const { suite, guests, vc } = menus;
    const hospitality = await suite.staff("given-hl", "hospitality");
    const creative = await suite.staff("given-cd", "creative");
    const stranger = await suite.staff("given-vc-else", "vendor_coordinator");
    const place = { projectId: id, projectRole: "staff", status: "active" } as const;
    await suite.prisma.projectMember.createMany({
      data: [hospitality, creative].map(({ userId }) => ({ ...place, userId })),
    });
    const after = (await of(id, reception)).given[0]?.id ?? null;
    for (const reader of [vc, guests.rsvp, hospitality]) {
      expect((await numbers(id, reader.subject)).status).toBe(200);
      expect((await numbers(id, reader.subject, "/file")).status).toBe(200);
      expect((await give(id, told(reception, { after }), reader.subject)).status).toBe(403);
    }
    expect((await numbers(id, creative.subject)).status).toBe(404);
    expect((await numbers(id, stranger.subject)).status).toBe(404);
    const family = await suite.family("given-family", id);
    expect((await numbers(id, family.subject)).status).toBe(404);
    await menus.ok(give(id, told(reception, { after }), SA));
    await guests.guestList(false);
    expect((await numbers(id)).status).toBe(404);
    await guests.guestList(true);
  });
});
