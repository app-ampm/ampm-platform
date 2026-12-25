import type { ClientMenuDetail, ClientMenuList, MenuDetail } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NOBODY } from "./functions-suite.js";
import { DINNER, newestOf, PM, startMenus, type MenusSuite } from "./menus-suite.js";
import type { Login } from "./weddings-suite.js";

/**
 * What a family reads of what will be served (CP-34, AC-09.1, D-380; permission-matrix §6): the versions it was shown,
 * dish by dish, and nothing that is the team's own.
 */
describe("The family's menus (e2e)", () => {
  let menus: MenusSuite;
  let id: string;
  let sangeet: string;
  let kiara: Login;
  let asha: Login;

  beforeAll(async () => {
    menus = await startMenus("E2E-FamilyMenus");
    id = await menus.wedding("Family");
    sangeet = (await menus.guests.add(id, { name: "Sangeet" })).id;
    kiara = await menus.approver("family-k", id);
    asha = await menus.suite.family("family-a", id);
  });
  afterAll(async () => menus.suite.close());

  const read = (menuId: string, who = kiara): Promise<ClientMenuDetail> =>
    menus.ok(menus.own(who, id, `/${menuId}`));
  const listed = async (who = kiara, projectId = id): Promise<ClientMenuList["items"]> =>
    (await menus.ok(menus.own(who, projectId))).items;
  const say = (menu: MenuDetail, body: object, who = kiara) =>
    menus.answer(who, newestOf(menu).approvalId, body);

  it("AC-09.1: reads every dish they were shown, and never a draft, a price or who cooks", async () => {
    const catererId = await menus.caterer(id, "Copper Pot");
    const extra = { title: "Sangeet dinner", platePrice: { minor: 340_000, currency: "INR" } };
    const menu = await menus.begin(id, sangeet, extra);
    await menus.ok(menus.at(PM, "patch", id, `/${menu.id}`, { catererId }));
    expect((await menus.own(kiara, id, `/${menu.id}`)).status).toBe(404);
    const first = await menus.shownAgain(id, menu.id);
    await menus.version(id, menu.id, { ...DINNER, summary: "Not ready for them" });

    const theirs = await read(menu.id);
    expect(theirs).toMatchObject({
      title: "Sangeet dinner",
      function: { id: sangeet, name: "Sangeet", isOff: false },
      serviceStyle: "buffet",
      standing: "waiting",
      coming: null,
      approval: { status: "submitted", canDecide: true, recordId: newestOf(first).id },
    });
    expect(theirs.versions).toHaveLength(1);
    expect(theirs.versions[0]).toMatchObject({ versionNumber: 1, status: "shared", answer: null });
    expect(theirs.versions[0]?.courses).toEqual(newestOf(first).courses);
    const [card] = await listed();
    expect(card?.current).toMatchObject({ versionNumber: 1, dishCount: 4 });
    const said = JSON.stringify([theirs, card]);
    for (const word of ["Copper Pot", "340000", "price", "diets", "Not ready", "draft"]) {
      expect(said, word).not.toContain(word);
    }
  });

  it("reads how many come once AMPM shows them, and never what each of them eats", async () => {
    const wedding = await menus.wedding("Counted");
    const { id: haldi } = await menus.guests.add(wedding, { name: "Haldi" });
    const lena = await menus.approver("counted-l", wedding);
    const menu = await menus.shown(wedding, haldi);
    const home = await menus.guests.household(wedding);
    await menus.guests.answer(wedding, home.guests[0]?.id ?? "", haldi, "attending");
    const theirs = async () => menus.ok(menus.own(lena, wedding, `/${menu.id}`));
    expect(await theirs()).toMatchObject({ coming: null });
    await menus.guests.showFamily(wedding);
    expect(await theirs()).toMatchObject({ coming: 1 });
  });

  it("reads a version it asked to have changed beside the one that took its place", async () => {
    const menu = await menus.shown(id, sangeet, { title: "Twice" });
    const comment = "No onion in the kadhi, please";
    expect((await say(menu, { decision: "revision_requested", comment })).status).toBe(200);
    expect(await read(menu.id)).toMatchObject({
      standing: "in_progress",
      versions: [{ status: "revision_requested", answer: { comment } }],
    });
    const next = await menus.shownAgain(id, menu.id, { ...DINNER, summary: "Without onion" });
    expect(await read(menu.id)).toMatchObject({
      standing: "waiting",
      versions: [
        { versionNumber: 2, status: "shared", summary: "Without onion" },
        { versionNumber: 1, status: "superseded", answer: { by: { id: kiara.userId } } },
      ],
    });
    await menus.ok(say(next, { decision: "approved" }));
    const settled = await read(menu.id);
    await menus.version(id, menu.id);
    // That AMPM is writing another is not said.
    expect(await read(menu.id)).toEqual(settled);
    expect(settled).toMatchObject({ standing: "approved", approval: { status: "approved" } });
  });

  it("loses what AMPM took back or put away, and gets it again when it returns", async () => {
    const taken = await menus.shown(id, sangeet, { title: "Taken back" });
    const { id: versionId } = newestOf(taken);
    await menus.ok(menus.at(PM, "post", id, `/${taken.id}/versions/${versionId}/withdraw`, {}));
    const away = await menus.shown(id, sangeet, { title: "Away" });
    await menus.ok(say(away, { decision: "approved" }));
    await menus.ok(menus.at(PM, "post", id, `/${away.id}/close`, {}));
    for (const menu of [taken, away]) {
      expect((await menus.own(kiara, id, `/${menu.id}`)).status, menu.title).toBe(404);
    }
    const titles = (await listed()).map(({ title }) => title);
    expect(titles).not.toContain("Taken back");
    expect(titles).not.toContain("Away");
    await menus.ok(menus.at(PM, "post", id, `/${away.id}/reopen`, {}));
    expect(await read(away.id)).toMatchObject({ standing: "approved" });
  });

  it("has nothing to decide about a function that was called off", async () => {
    const wedding = await menus.wedding("Off");
    const { id: brunch } = await menus.guests.add(wedding, { name: "Brunch" });
    const noor = await menus.approver("off-n", wedding);
    const menu = await menus.shown(wedding, brunch);
    await menus.suite.prisma.weddingFunction.update({
      where: { id: brunch },
      data: { status: "cancelled", cancelledAt: new Date() },
    });
    const [card] = await listed(noor, wedding);
    expect(card).toMatchObject({ standing: "in_progress", function: { isOff: true } });
    expect((await say(menu, { decision: "approved" }, noor)).status).toBe(409);
  });

  it("lists those that wait for them first, the soonest at the top", async () => {
    const wedding = await menus.wedding("Order");
    const { id: haldi } = await menus.guests.add(wedding, { name: "Haldi" });
    const lena = await menus.approver("order-l", wedding);
    await menus.shown(wedding, haldi, { title: "Later" });
    const soon = await menus.begin(wedding, haldi, { title: "Soon" });
    const { id: versionId } = newestOf(await menus.version(wedding, soon.id));
    const answerBy = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    await menus.ok(menus.share(wedding, { menuId: soon.id, versionId }, { answerBy }));
    const done = await menus.shown(wedding, haldi, { title: "Done" });
    await menus.ok(say(done, { decision: "approved" }, lena));
    const items = await listed(lena, wedding);
    expect(items.map(({ title, standing }) => [title, standing])).toEqual([
      ["Soon", "waiting"],
      ["Later", "waiting"],
      ["Done", "approved"],
    ]);
    expect(items[0]?.current.answerBy).toBe(answerBy);
  });

  it("is read by everyone on the wedding, and is absent for everybody else", async () => {
    const menu = await menus.shown(id, sangeet, { title: "Whose" });
    expect((await read(menu.id, asha)).approval).toMatchObject({ canDecide: false });
    expect((await say(menu, { decision: "approved" }, asha)).status).toBe(403);
    const another = await menus.wedding("Another");
    const stranger = await menus.suite.family("family-s", another);
    const paths = ["", `/${menu.id}`];
    for (const who of [stranger.subject, "local:prospect", PM]) {
      for (const path of paths) {
        const res = await menus.own({ ...stranger, subject: who }, id, path);
        expect(res.status, `${who} ${path}`).toBe(404);
      }
    }
    expect((await menus.own(stranger, another, `/${menu.id}`)).status).toBe(404);
    expect((await menus.own(kiara, id, `/${NOBODY}`)).status).toBe(404);
  });

  it("is not there while the guests are switched off", async () => {
    await menus.guests.guestList(false);
    expect((await menus.own(kiara, id)).status).toBe(404);
    await menus.guests.guestList(true);
    expect((await menus.own(kiara, id)).status).toBe(200);
  });
});
