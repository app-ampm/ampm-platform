import type { MenuDetail, MenuNumbers } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NOBODY } from "./functions-suite.js";
import { newestOf, PM, SA, startMenus, type MenusSuite } from "./menus-suite.js";
import { WEDDINGS } from "./weddings-suite.js";

const rupees = (amount: number) => ({ minor: amount * 100, currency: "INR" });

/** What stands beside a menu's dishes: how many come, who cooks, and what a plate costs (AC-11.1, D-378). */
describe("What a menu is for (e2e)", () => {
  let menus: MenusSuite;
  let id: string;

  beforeAll(async () => {
    menus = await startMenus("E2E-MenuFacts");
    id = await menus.wedding("Facts");
    await menus.approver("facts-k", id);
  });
  afterAll(async () => menus.suite.close());

  const change = (menuId: string, body: object, who = PM) =>
    menus.at(who, "patch", id, `/${menuId}`, body);
  const faults = async (sent: ReturnType<MenusSuite["at"]>) => {
    const { status, body } = await sent;
    return [status, body.error.details.map(({ path }: { path: string }) => path)];
  };

  it("AC-11.1: its numbers follow the guests’ answers, whoever changed one last", async () => {
    const { guests } = menus;
    const { id: haldi } = await guests.add(id, { name: "Haldi" });
    const { id: vows } = await guests.add(id, { name: "Vows" });
    const menu = await menus.begin(id, haldi);
    const numbers = async (subject?: string): Promise<MenuNumbers | null> =>
      (await menus.one(id, menu.id, subject)).numbers;
    expect(await numbers()).toMatchObject({ invited: 0, coming: 0, diets: [] });

    const home = await guests.household(id, {
      guests: [
        { firstName: "Asha", dietaryPreference: "jain" },
        { firstName: "Bela", dietaryPreference: "veg" },
        { firstName: "Chirag", ageBand: "child" },
      ],
    });
    const [asha, bela, chirag] = home.guests.map((guest) => guest.id) as [string, string, string];
    await guests.answer(id, asha, haldi, "attending");
    await guests.answer(id, bela, haldi, "no_response");
    await guests.answer(id, chirag, haldi, "attending");
    // Who comes to another function eats there.
    await guests.answer(id, bela, vows, "attending");
    expect(await numbers()).toMatchObject({ invited: 3, coming: 2, noReply: 1, children: 1 });

    const says = (guestId: string, status: string) =>
      guests.on(guests.rsvp.subject, "post", id, `/households/${home.id}/replies`, {
        channel: "phone",
        answers: [{ guestId, functionId: haldi, status }],
      });
    expect((await says(bela, "attending")).status).toBe(201);
    expect((await says(asha, "not_attending")).status).toBe(201);
    const after = await numbers();
    expect(after).toMatchObject({ invited: 3, coming: 2, noReply: 0, children: 1 });
    expect(after?.diets).toContainEqual({ diet: "veg", guests: 1 });
    expect(after?.diets.some(({ diet }) => diet === "jain")).toBe(false);
    const [item] = (await menus.listed(id)).filter((listed) => listed.id === menu.id);
    expect(item?.numbers).toEqual(after);
    // Nobody is named by it.
    expect(JSON.stringify(item)).not.toMatch(/Asha|Bela|Chirag/);
  });

  it("is for a function of the wedding that goes ahead", async () => {
    const { guests, suite } = menus;
    const sangeet = await guests.add(id, { name: "Sangeet" });
    const elsewhere = await guests.add(await menus.wedding("Elsewhere"));
    const off = await guests.add(id, { name: "Called off" });
    const begun = await menus.begin(id, off.id);
    const versionId = newestOf(await menus.version(id, begun.id)).id;
    await suite.prisma.weddingFunction.update({
      where: { id: off.id },
      data: { status: "cancelled", cancelledAt: new Date() },
    });
    const start = (functionId: string) =>
      menus.at(PM, "post", id, "", { title: "Lunch", functionId, serviceStyle: "plated" });
    for (const functionId of [NOBODY, elsewhere.id, off.id]) {
      expect(await faults(start(functionId)), functionId).toEqual([400, ["functionId"]]);
    }
    const refused = await menus.share(id, { menuId: begun.id, versionId });
    expect(refused.status).toBe(409);
    expect(await menus.one(id, begun.id)).toMatchObject({
      function: { isOff: true },
      numbers: null,
    });
    // It moves to one that goes ahead, until the family was shown it.
    await menus.ok(change(begun.id, { functionId: sangeet.id }));
    await menus.ok(menus.share(id, { menuId: begun.id, versionId }));
    const { id: vows } = await guests.add(id, { name: "Vows" });
    expect((await change(begun.id, { functionId: vows })).status).toBe(409);
    await menus.ok(change(begun.id, { title: "Sangeet dinner", functionId: sangeet.id }));
  });

  it("is cooked by the hotel, or by a vendor who is still on the wedding", async () => {
    const { id: functionId } = await menus.guests.add(id, { name: "Lunch" });
    const caterer = await menus.caterer(id, "Royal Kitchens");
    const menu = await menus.begin(id, functionId, { catererId: caterer });
    expect(menu.cook).toEqual({
      by: "vendor",
      vendor: { id: caterer, name: "E2E-MenuFacts Royal Kitchens" },
    });
    // The RSVP team reads no vendors, so it reads that one cooks and not which.
    const { subject: rsvp } = menus.guests.rsvp;
    expect((await menus.one(id, menu.id, rsvp)).cook).toEqual({ by: "vendor", vendor: null });
    const gone = await menus.caterer(id, "Taken off", true);
    for (const catererId of [NOBODY, gone]) {
      expect(await faults(change(menu.id, { catererId }))).toEqual([400, ["catererId"]]);
    }
    const back: MenuDetail = await menus.ok(change(menu.id, { catererId: null }));
    expect(back.cook).toEqual({ by: "hotel" });
  });

  it("says what a plate costs to whoever has a part in the budget, and to nobody else", async () => {
    const { id: functionId } = await menus.guests.add(id, { name: "Gala" });
    const category = await menus.suite.prisma.budgetCategory.findFirstOrThrow({
      where: { categoryKey: "food_and_drink" },
    });
    const food = await menus.ok(
      menus.suite.call(PM, "post", `${WEDDINGS}/${id}/budget/lines`, {
        title: "Food at the hotel",
        categoryId: category.id,
        side: "hotel",
        estimate: rupees(500_000),
      }),
    );
    const priced = { platePrice: rupees(2650.5), budgetLineId: food.id };
    const menu = await menus.ok(
      menus.at(PM, "post", id, "", { title: "Gala", functionId, serviceStyle: "mixed", ...priced }),
    );
    expect(menu.price).toEqual({
      plate: rupees(2650.5),
      line: { id: food.id, title: "Food at the hotel" },
    });
    const seen = async (subject: string) => (await menus.one(id, menu.id, subject)).price;
    expect(await seen(menus.guests.rsvp.subject)).toBeNull();
    // The Vendor Coordinator has the vendors' lines, and this one is the hotel's.
    expect(await seen(menus.vc.subject)).toEqual({ plate: rupees(2650.5), line: null });
    const theirs = { budgetLineId: food.id };
    expect(await faults(change(menu.id, theirs, menus.vc.subject))).toEqual([
      400,
      ["budgetLineId"],
    ]);
    expect(await faults(change(menu.id, { budgetLineId: NOBODY }))).toEqual([
      400,
      ["budgetLineId"],
    ]);
    expect(await faults(change(menu.id, { platePrice: rupees(-1) }))).toEqual([
      400,
      ["platePrice"],
    ]);
    // Another change of the menu leaves the price and its line where they are.
    const renamed = await menus.ok(change(menu.id, { title: "Gala dinner" }, menus.vc.subject));
    expect(renamed.title).toBe("Gala dinner");
    expect((await menus.one(id, menu.id, SA)).price).toEqual(menu.price);
    expect((await menus.ok(change(menu.id, { platePrice: null }))).price.plate).toBeNull();
  });
});
