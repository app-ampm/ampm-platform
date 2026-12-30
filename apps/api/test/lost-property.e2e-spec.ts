import { randomUUID } from "node:crypto";

import {
  addDays,
  indiaDay,
  type LostItem,
  type LostItemAddRequest,
  type LostItemMoveRequest,
} from "@ampm/core";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { LocalIdentityAdapter } from "../src/identity/local.adapter.js";
import { LostPropertyBoard } from "../src/modules/lost-property/lost-property-board.service.js";
import { LostPropertyRecord } from "../src/modules/lost-property/lost-property.record.js";
import { jpeg } from "./designs-suite.js";
import { auditsOf, faultsOf } from "./functions-suite.js";
import { filesOf } from "./photo-files.js";
import { startWeddingDay, type WeddingDaySuite } from "./wedding-day-suite.js";
import type { Login } from "./weddings-suite.js";

const PAGE = "/lost-property";
const PM = "local:pm";
const TODAY = indiaDay(new Date());

/** What was found at a wedding, and who took it back (TW-45, D-425). */
describe("Lost and found (e2e)", () => {
  let day: WeddingDaySuite;
  let hanna: Login;
  let rsvp: Login;
  let projectId: string;
  let functionId: string;
  let guestId: string;
  let householdId: string;

  const list = async (): Promise<LostItem[]> =>
    (await day.on(PM, "get", projectId, PAGE)).body.data.items;
  const add = (body: Partial<LostItemAddRequest> = {}, subject = hanna.subject) =>
    day.on(subject, "post", projectId, PAGE, {
      ...{ what: "Gold earring", place: "By the stage", functionId, foundOn: TODAY },
      ...{ keptAt: null, ...body },
    });
  const found = async (what: string): Promise<LostItem> => {
    const res = await add({ what });
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    const item = (res.body.data.items as LostItem[]).find((each) => each.what === what);
    if (!item) throw new Error(`${what} is not on the list`);
    return item;
  };
  const move = (
    { id, version }: Pick<LostItem, "id" | "version">,
    body: Omit<LostItemMoveRequest, "version">,
    subject = hanna.subject,
  ) => day.on(subject, "put", projectId, `${PAGE}/${id}/status`, { version, ...body });
  const moved = async (...sent: Parameters<typeof move>): Promise<LostItem> => {
    const res = await move(...sent);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const item = (res.body.data.items as LostItem[]).find(({ id }) => id === sent[0].id);
    if (!item) throw new Error("it is gone from the list");
    return item;
  };
  const photo = async ({ id }: LostItem, photoId: string, subject = hanna.subject) => {
    const adapter = new LocalIdentityAdapter(process.env["IDENTITY_LOCAL_SECRET"] ?? "");
    return request(day.suite.app.getHttpServer())
      .post(`/projects-admin/weddings/${projectId}${PAGE}/${id}/photos/${photoId}`)
      .set("authorization", `Bearer ${await adapter.mint(subject)}`)
      .set("content-type", "application/octet-stream")
      .send(await jpeg());
  };

  beforeAll(async () => {
    day = await startWeddingDay("E2E-LostProperty");
    hanna = await day.suite.staff("Hanna", "hospitality");
    rsvp = await day.suite.staff("Ravi", "rsvp_team");
    ({ projectId, functionId } = await day.dayWedding("E2E-LostProperty Asha", hanna, rsvp));
    await day.guestList(true);
    const home = await day.household(projectId, {
      name: "Kapoor",
      guests: [{ firstName: "Meera", lastName: "Kapoor" }],
    });
    householdId = home.id;
    guestId = home.guests[0]?.id ?? "";
    await day.weddingDay(true);
  });
  afterAll(async () => day.suite.close());

  it("is written down with where and when it was found, and waits", async () => {
    const earring = await found("Gold earring");
    expect(earring).toMatchObject({
      ...{ place: "By the stage", functionId, foundOn: TODAY, status: "logged" },
      ...{ owner: null, outcome: null, settledAt: null, by: expect.any(String), photos: [] },
    });
    const later = await add({ foundOn: addDays(TODAY, 1) });
    expect(Object.keys(faultsOf(later))).toEqual(["foundOn"]);
  });

  it("is kept for a guest, given back to them, and taken back when that was wrong", async () => {
    const shawl = await found("Shawl");
    const claimed = await moved(shawl, { status: "claimed", owner: { guestId } });
    const owner = { guestId, name: "Meera Kapoor", household: "Kapoor" };
    expect(claimed).toMatchObject({ status: "claimed", owner });
    const returned = await moved(claimed, { status: "returned" });
    expect(returned).toMatchObject({ owner, settledAt: expect.any(String) });
    const again = await moved(returned, { status: "claimed" });
    expect(again).toMatchObject({ status: "claimed", owner, settledAt: null });
    expect(await moved(again, { status: "logged" })).toMatchObject({ owner: null });
    const audits = await auditsOf(day.suite, shawl.id);
    expect(audits.map(({ afterJson }) => afterJson)).toMatchObject([
      { what: "Shawl" },
      { status: "claimed", ownerId: guestId },
      { status: "returned" },
      { status: "claimed" },
      { status: "logged", ownerId: null },
    ]);
  });

  it("goes to somebody who is on no list, by name, and the log keeps no name", async () => {
    const guitar = await found("Guitar");
    const returned = await moved(guitar, { status: "returned", owner: { name: "Sunny" } });
    expect(returned.owner).toEqual({ guestId: null, name: "Sunny", household: null });
    expect(JSON.stringify(await auditsOf(day.suite, guitar.id))).not.toContain("Sunny");
  });

  it("goes elsewhere with a word about where, and says who took it or whose it is", async () => {
    const phone = await found("Charger");
    const [silent, nobody, whose] = [
      await move(phone, { status: "disposed" }),
      await move(phone, { status: "returned" }),
      await move(phone, { status: "claimed" }),
    ];
    expect(faultsOf(silent)).toEqual({ outcome: "Say what became of it" });
    expect(faultsOf(nobody)).toEqual({ owner: "Say who took it" });
    expect(faultsOf(whose)).toEqual({ owner: "Say whose it is" });
    const outcome = "Left with the hotel's front desk";
    const gone = await moved(phone, { status: "disposed", outcome });
    expect(gone).toMatchObject({ status: "disposed", outcome, owner: null });
    expect((await move(gone, { status: "returned", owner: { guestId } })).status).toBe(409);
    expect(await moved(gone, { status: "logged" })).toMatchObject({ outcome: null });
  });

  it("refuses a guest of another wedding, and a change of something that stands otherwise", async () => {
    const bag = await found("Bag");
    const stranger = await move(bag, { status: "claimed", owner: { guestId: randomUUID() } });
    expect(faultsOf(stranger)).toEqual({ owner: "They are no longer on the guest list" });
    await moved(bag, { status: "claimed", owner: { guestId } });
    expect((await move(bag, { status: "disposed", outcome: "Given away" })).status).toBe(409);
  });

  it("holds three photos of the team's own, each once, and gives one up again", async () => {
    const box = await found("Jewellery box");
    const [first, ...others] = [randomUUID(), randomUUID(), randomUUID()];
    for (const id of [first, first, ...others]) expect((await photo(box, id)).status).toBe(201);
    expect((await photo(box, randomUUID())).status).toBe(409);
    const [kept] = (await list()).filter(({ id }) => id === box.id);
    expect(kept?.photos.map(({ id }) => id).sort()).toEqual([first, ...others].sort());
    const files = await filesOf(day, first);
    await expect(files.stored()).resolves.toBe(3);
    const off = await day.on(PM, "delete", projectId, `${PAGE}/${box.id}/photos/${first}`);
    expect(off.status, JSON.stringify(off.body)).toBe(200);
    await expect(files.stored()).resolves.toBe(0);
    const row = await day.suite.prisma.mediaAsset.findFirstOrThrow({ where: { id: others[0] } });
    expect(row).toMatchObject({ visibility: "internal", ownerType: "lost_item" });
  });

  it("is changed by whoever runs the wedding, read by the RSVP team, and closed to the rest", async () => {
    const key = await found("Room key");
    const at = `${PAGE}/${key.id}`;
    const change = { version: key.version, keptAt: "Hospitality desk" };
    expect((await day.on(PM, "patch", projectId, at, change)).status).toBe(200);
    expect((await list()).find(({ id }) => id === key.id)?.keptAt).toBe("Hospitality desk");
    expect((await day.on(rsvp.subject, "get", projectId, PAGE)).status).toBe(200);
    expect((await add({}, rsvp.subject)).status).toBe(403);
    expect((await add({}, PM)).status).toBe(403);
    expect((await photo(key, randomUUID(), rsvp.subject)).status).toBe(403);
    for (const subject of ["local:fa", "local:cd", "local:client"]) {
      expect((await day.on(subject, "get", projectId, PAGE)).status).toBe(404);
    }
  });

  it("knows what still waits, and tells a guest what is kept for them until they are erased", async () => {
    const watch = await found("Watch");
    await moved(watch, { status: "claimed", owner: { guestId } });
    const open = await day.suite.app.get(LostPropertyBoard).stillOpen(projectId);
    expect(open.map(({ name }) => name)).toContain("Watch");
    const held = () =>
      day.suite.app.get(LostPropertyRecord).held({ projectId, guestId, householdId });
    expect(JSON.stringify(await held())).toContain("We are keeping it for you");
    // Somebody typed her name, and did not choose her from the list.
    const shawl = await found("Shawl");
    await moved(shawl, { status: "claimed", owner: { name: "meera kapoor" } });
    expect(JSON.stringify(await held())).toContain("Shawl");
    const at = `/guests-admin/data/weddings/${projectId}/guests/${guestId}/erase`;
    await day.suite.call("local:admin", "post", at, { askedBy: "guest" });
    expect((await held()).parts).toEqual([{ title: "What you lost", facts: [] }]);
    const names = new Map((await list()).map(({ id, owner }) => [id, owner?.name]));
    expect([names.get(watch.id), names.get(shawl.id)]).toEqual(["Erased", "Erased"]);
  });

  it("isn’t there while the wedding day is switched off", async () => {
    await day.weddingDay(false);
    expect((await day.on(PM, "get", projectId, PAGE)).status).toBe(404);
    await day.weddingDay(true);
  });
});
