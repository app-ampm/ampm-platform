import type { MenuDetail } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, DAY, messageOf } from "./functions-suite.js";
import { DINNER, newestOf, PM, SA, startMenus, type MenusSuite } from "./menus-suite.js";
import { YEAR, type Login } from "./weddings-suite.js";

const YES = { decision: "approved" };
const CHANGES = { decision: "revision_requested", comment: "No bitter gourd, please" };

/** What is served at a wedding's functions, version by version, up to the family's yes (TW-35, AC-11.1, D-378). */
describe("Menus (e2e)", () => {
  let menus: MenusSuite;
  let id: string;
  let sangeet: string;
  let kiara: Login;

  beforeAll(async () => {
    menus = await startMenus("E2E-Menus");
    id = await menus.wedding("Menus");
    sangeet = (await menus.guests.add(id, { name: "Sangeet" })).id;
    kiara = await menus.approver("menus-k", id);
  });
  afterAll(async () => menus.suite.close());

  const send = (method: "post" | "patch" | "delete", path: string, body?: object, who = PM) =>
    menus.at(who, method, id, path, body);
  const say = async (menu: MenuDetail, body: object) =>
    menus.ok(menus.answer(kiara, newestOf(menu).approvalId, body));
  const standing = async ({ id: menuId }: Pick<MenuDetail, "id">) => {
    const { status, isShownToFamily, versions } = await menus.one(id, menuId);
    return [status, isShownToFamily, versions.map((version) => version.status)];
  };

  it("begins with nothing in it, and keeps one version in the making", async () => {
    const menu = await menus.begin(id, sangeet, { title: "Gala dinner" });
    expect(menu).toMatchObject({
      title: "Gala dinner",
      function: { id: sangeet, name: "Sangeet", typeKey: "sangeet", date: DAY, isOff: false },
      serviceStyle: "buffet",
      cook: { by: "hotel" },
      price: { plate: null, line: null },
      status: "draft",
      isShownToFamily: false,
      versions: [],
    });
    const version = newestOf(await menus.version(id, menu.id));
    expect(version).toMatchObject({ versionNumber: 1, status: "draft", summary: DINNER.summary });
    expect(
      version.courses.map(({ name, dishes }) => [name, dishes.map((dish) => dish.name)]),
    ).toEqual([
      ["To start", ["Paneer tikka", "Galouti kebab"]],
      ["Sweet", ["Ghevar with rabri", "Kesar phirni"]],
    ]);
    expect((await send("post", `/${menu.id}/versions`, {})).status).toBe(409);

    // The dishes sent take the place of those there were, and the rest stays.
    const courses = [{ name: "Sweet", dishes: [{ name: "Phirni", food: "veg" }] }];
    const changed = await menus.ok(
      send("patch", `/${menu.id}/versions/${version.id}`, { courses }),
    );
    expect(newestOf(changed)).toMatchObject({
      summary: DINNER.summary,
      courses: [{ name: "Sweet", dishes: [{ name: "Phirni", description: null, marks: [] }] }],
    });
    const listed = (await menus.listed(id)).find((item) => item.id === menu.id);
    expect(listed?.current).toMatchObject({ versionNumber: 1, dishCount: 1 });
    const without = await menus.ok(
      send("delete", `/${menu.id}/versions/${version.id}`, undefined, SA),
    );
    expect(without).toMatchObject({ status: "draft", versions: [] });
    expect(newestOf(await menus.version(id, menu.id)).versionNumber).toBe(1);
  });

  it("goes to the family once it has a dish, and is fixed from then on", async () => {
    const menu = await menus.begin(id, sangeet);
    const versionId = newestOf(await menus.version(id, menu.id, {})).id;
    const refused = await menus.share(id, { menuId: menu.id, versionId });
    expect([refused.status, messageOf(refused)]).toEqual([409, "Add the dishes first"]);
    const at = `/${menu.id}/versions/${versionId}`;
    await menus.ok(send("patch", at, { courses: DINNER.courses }));
    const shared = await menus.ok(menus.share(id, { menuId: menu.id, versionId }));
    expect(shared).toMatchObject({ status: "review", isShownToFamily: true });
    expect(newestOf(shared)).toMatchObject({
      status: "shared",
      shared: { by: { name: expect.any(String) } },
    });
    const fixed = await Promise.all([
      send("patch", at, { summary: "Another" }),
      send("delete", at, undefined, SA),
      send("post", `${at}/share`, {}),
      send("delete", `/${menu.id}`, undefined, SA),
    ]);
    expect(fixed.map(({ status }) => status)).toEqual([409, 409, 409, 409]);
  });

  it("is answered before its function is held", async () => {
    const menu = await menus.begin(id, sangeet);
    const at = { menuId: menu.id, versionId: newestOf(await menus.version(id, menu.id)).id };
    const late = await menus.share(id, at, { answerBy: `${YEAR}-11-22` });
    expect(late.status).toBe(400);
    expect(late.body.error.details).toEqual([
      { path: "answerBy", message: "Its function is before that day. Choose an earlier one" },
    ]);
    const shared = await menus.ok(menus.share(id, at, { answerBy: DAY }));
    expect(newestOf(shared).answerBy).toBe(DAY);
  });

  it("a yes makes it approved, and a newer version waits for its own", async () => {
    const first = await menus.shown(id, sangeet, { title: "Agreed, then better" });
    const { approvalId, id: versionId } = newestOf(first);
    const asked = await menus.ok(
      menus.suite.call(SA, "get", `/approvals-admin/approvals/${approvalId}`),
    );
    expect(asked).toMatchObject({
      title: "Agreed, then better",
      opens: { entityType: "menu", entityId: first.id },
      amount: null,
    });
    await say(first, YES);
    expect(await standing(first)).toEqual(["approved", true, ["approved"]]);
    const written = await auditsOf(menus.suite, versionId);
    expect(written.map(({ action }) => action)).toEqual(["create", "share", "approve"]);

    const second = await menus.shownAgain(id, first.id);
    expect(await standing(first)).toEqual(["review", true, ["shared", "approved"]]);
    await say(second, CHANGES);
    expect(await standing(first)).toEqual(["draft", true, ["revision_requested", "approved"]]);
    expect(newestOf(await menus.one(id, first.id)).answer).toMatchObject({
      by: { id: kiara.userId },
      comment: CHANGES.comment,
    });
    await say(await menus.shownAgain(id, first.id), YES);
    const over = ["approved", "superseded", "superseded"];
    expect(await standing(first)).toEqual(["approved", true, over]);
  });

  it("is taken back, put away, and brought back with what they saw", async () => {
    const first = await menus.shown(id, sangeet, { title: "Away and back" });
    await say(first, YES);
    const { id: versionId, approvalId } = newestOf(await menus.shownAgain(id, first.id));
    await menus.ok(send("post", `/${first.id}/versions/${versionId}/withdraw`));
    expect(await standing(first)).toEqual(["approved", true, ["withdrawn", "approved"]]);
    expect((await menus.answer(kiara, approvalId, YES)).status).toBe(409);
    await menus.ok(send("post", `/${first.id}/close`));
    expect(await standing(first)).toEqual(["closed", false, ["withdrawn", "approved"]]);
    expect((await send("post", `/${first.id}/close`)).status).toBe(409);
    expect((await send("post", `/${first.id}/versions`, DINNER)).status).toBe(409);
    expect((await send("patch", `/${first.id}`, { title: "New" })).status).toBe(409);
    await menus.ok(send("post", `/${first.id}/reopen`));
    expect(await standing(first)).toEqual(["approved", true, ["withdrawn", "approved"]]);
  });

  it("lists those the family is deciding on first, and those put away last", async () => {
    const wedding = await menus.wedding("Order");
    await menus.approver("menus-o", wedding);
    const later = await menus.guests.add(wedding, { name: "Vows", functionDate: `${YEAR}-11-22` });
    const sooner = await menus.guests.add(wedding, { name: "Haldi" });
    const gone = await menus.begin(wedding, sooner.id, { title: "Gone" });
    await menus.ok(menus.at(PM, "post", wedding, `/${gone.id}/close`));
    await menus.begin(wedding, later.id, { title: "Vows lunch" });
    await menus.begin(wedding, sooner.id, { title: "Haldi lunch" });
    await menus.shown(wedding, later.id, { title: "Vows dinner" });
    const titles = (await menus.listed(wedding)).map(({ title }) => title);
    expect(titles).toEqual(["Vows dinner", "Haldi lunch", "Vows lunch", "Gone"]);
  });
});
