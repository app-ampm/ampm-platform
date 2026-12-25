import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { NOBODY } from "./functions-suite.js";
import { DINNER, newestOf, PM, SA, startMenus, type MenusSuite } from "./menus-suite.js";
import type { Login } from "./weddings-suite.js";

const YES = { decision: "approved" };

/** Who works on a wedding's menus (permission-matrix §5.12, §7, D-378). */
describe("Who reads the menus (e2e)", () => {
  let menus: MenusSuite;
  let id: string;
  let sangeet: string;
  let kiara: Login;

  beforeAll(async () => {
    menus = await startMenus("E2E-MenuAccess");
    id = await menus.wedding("Access");
    sangeet = (await menus.guests.add(id, { name: "Sangeet" })).id;
    kiara = await menus.approver("access-k", id);
  });
  afterAll(async () => menus.suite.close());

  it("lets the Vendor Coordinator write one, and show the family none", async () => {
    const { subject } = menus.vc;
    const menu = await menus.begin(id, sangeet);
    const at = `/${menu.id}/versions/${newestOf(await menus.version(id, menu.id)).id}`;
    const send = (method: "post" | "patch" | "delete", path: string, body?: object) =>
      menus.at(subject, method, id, path, body);
    await menus.ok(send("patch", at, { summary: "Lighter" }));
    await menus.ok(send("patch", `/${menu.id}`, { serviceStyle: "live_counters" }));
    const refused = await Promise.all([
      send("post", `${at}/share`, {}),
      send("post", `/${menu.id}/close`),
      send("delete", at),
      send("delete", `/${menu.id}`),
    ]);
    expect(refused.map(({ status }) => status)).toEqual([403, 403, 403, 403]);
    // The Project Manager shows one, and only the Super Admin deletes one.
    expect((await menus.at(PM, "delete", id, at)).status).toBe(403);
    await menus.ok(menus.at(PM, "post", id, `${at}/share`, {}));
    expect((await menus.at(subject, "post", id, `${at}/withdraw`)).status).toBe(403);
    const spare = await menus.begin(id, sangeet, { title: "Never shown" });
    await menus.ok(menus.at(SA, "delete", id, `/${spare.id}`));
    expect((await menus.at(SA, "get", id, `/${spare.id}`)).status).toBe(404);
  });

  it("is read by the rest of the wedding’s team, each with what is theirs beside the dishes", async () => {
    const menu = await menus.begin(id, sangeet, { title: "Read by all" });
    await menus.version(id, menu.id);
    const { staff } = menus.suite;
    const cd = await staff("menus-cd", "creative", id);
    const hl = await staff("menus-hl", "hospitality", id);
    const seen = { [cd.subject]: [true, false], [hl.subject]: [true, true] };
    seen[menus.guests.rsvp.subject] = [false, true];
    for (const [subject, [price, numbers]] of Object.entries(seen)) {
      const read = await menus.one(id, menu.id, subject);
      expect([read.price !== null, read.numbers !== null], subject).toEqual([price, numbers]);
      expect(newestOf(read).courses).toHaveLength(DINNER.courses?.length ?? 0);
      const body = { title: "Mine", functionId: sangeet, serviceStyle: "buffet" };
      expect((await menus.at(subject, "post", id, "", body)).status, subject).toBe(403);
      expect((await menus.at(subject, "patch", id, `/${menu.id}`, body)).status).toBe(403);
    }
  });

  it("answers as if there were none to anybody else", async () => {
    const menu = await menus.begin(id, sangeet, { title: "Not theirs" });
    const { suite, guests } = menus;
    const stranger = await suite.staff("menus-out", "vendor_coordinator");
    const others = [stranger, kiara].map(({ subject }) => subject);
    for (const subject of [...others, "local:fa", "local:ht", "local:demo"]) {
      for (const path of ["", `/${menu.id}`]) {
        const { status } = await menus.at(subject, "get", id, path);
        expect([403, 404], subject + path).toContain(status);
      }
    }
    expect((await menus.at(SA, "get", id, `/${NOBODY}`)).status).toBe(404);
    const elsewhere = await menus.wedding("Elsewhere");
    expect((await menus.at(SA, "get", elsewhere, `/${menu.id}`)).status).toBe(404);
    await guests.guestList(false);
    try {
      expect((await menus.at(SA, "get", id)).status).toBe(404);
      expect((await menus.at(PM, "post", id, `/${menu.id}/close`)).status).toBe(404);
    } finally {
      await guests.guestList(true);
    }
  });

  it("tells whoever asked and runs the wedding what the family said, and names no menu", async () => {
    const { prisma, userId } = menus.suite;
    const wedding = await menus.wedding("Answers");
    const theirs = await menus.approver("access-t", wedding);
    const { id: functionId } = await menus.guests.add(wedding);
    const { approvalId } = newestOf(await menus.shown(wedding, functionId, { title: "Answered" }));
    const heard = async () =>
      prisma.notification.findMany({
        where: { templateKey: "menu.answered", entityId: wedding, channel: "in_app" },
      });
    expect(await heard()).toHaveLength(0);
    expect((await menus.answer(theirs, approvalId, YES)).status).toBe(200);
    const told = await heard();
    expect(told.map(({ recipientId }) => recipientId)).toEqual([await userId(PM)]);
    expect(JSON.stringify(told)).not.toContain("Answered");
  });
});
