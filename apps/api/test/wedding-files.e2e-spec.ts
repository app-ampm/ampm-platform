import type { FamilyFile, WeddingFile } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { SAMPLE_WEDDING, restoreSampleWedding } from "../src/modules/demo/sample-wedding.js";
import { FA, PM, SA } from "./budget-suite.js";
import { messageOf, NOBODY } from "./functions-suite.js";
import { closedMeanwhile } from "./locks.js";
import { startPayments, type PaymentsSuite } from "./payments-suite.js";
import { weddingFilesOn, type WeddingFilesCalls } from "./wedding-files-suite.js";
import type { Login } from "./weddings-suite.js";

const titlesOf = (files: readonly { readonly title: string }[]) => files.map(({ title }) => title);

/** The files kept with a wedding itself: who adds, shows, opens and takes them off (TW-44, CP-38, D-339, AC-20.5). */
describe("A wedding's own files (e2e)", () => {
  let payments: PaymentsSuite;
  let files: WeddingFilesCalls;
  let id: string;
  let kiara: Login;
  let arjun: Login;

  beforeAll(async () => {
    payments = await startPayments("E2E-Files");
    files = weddingFilesOn(payments.suite);
    id = await payments.suite.wedding("Kapoor");
    kiara = await payments.suite.family("fil-k", id);
    arjun = await payments.suite.family("fil-a", id);
  });
  afterAll(async () => payments.suite.close());

  const idOf = (fileId: string) => ({ id: fileId });
  const statusOf = async (sent: Promise<{ readonly status: number }>) => (await sent).status;
  const fileNow = async (title: string): Promise<WeddingFile> => {
    const found = (await files.list(SA, id)).find((file) => file.title === title);
    if (!found) throw new Error(`${title} is not among them`);
    return found;
  };
  const theirNow = async (title: string): Promise<FamilyFile | undefined> =>
    (await files.theirs(kiara, id)).find((file) => file.title === title);

  it("keeps a new file with the team until someone shares it, and tells the family once", async () => {
    const title = "Seats by the lake";
    const plan = await files.add(PM, id, { title });
    expect(plan).toMatchObject({
      title,
      source: "wedding",
      type: "floor_plan",
      versionNumber: 1,
      byFamily: false,
      about: null,
      familyVersion: null,
      earlier: [],
    });
    expect(await theirNow(title)).toBeUndefined();
    expect(await statusOf(files.theirLink(kiara.subject, id, plan.id))).toBe(404);

    expect(await statusOf(files.move(PM, id, plan.id, "share"))).toBe(200);
    expect(await fileNow(title)).toMatchObject({ familyVersion: 1 });
    expect(await theirNow(title)).toMatchObject({ ...idOf(plan.id), addedBy: null, asks: null });
    const link = await files.theirLink(arjun.subject, id, plan.id);
    expect(link.status).toBe(201);
    const file = await files.open(link.body.data);
    expect((file.body as Buffer).subarray(0, 5).toString()).toBe("%PDF-");

    // One more, a minute later, is news they have had.
    const second = await files.add(PM, id, { title: "The way there" });
    await files.move(PM, id, second.id, "share");
    expect(await payments.heard(kiara.userId, id)).toEqual(["file.shared"]);
    expect(await payments.audit("document", plan.id)).toEqual(["create", "share"]);
    expect((await files.move(PM, id, plan.id, "share")).body.error.message).toMatch(/already/);
  });

  it("keeps a newer version with the team while the family has the one it was given", async () => {
    const title = "Rain plan";
    const first = await files.add(PM, id, { title });
    await files.move(PM, id, first.id, "share");
    const second = await files.add(PM, id, { title: "Rain plan, again", replaces: first.id });
    expect(second).toMatchObject({ versionNumber: 2, familyVersion: 1 });
    expect(second.earlier.map((version) => version.title)).toEqual([title]);
    expect(await theirNow(title)).toMatchObject(idOf(first.id));
    expect(await statusOf(files.theirLink(kiara.subject, id, second.id))).toBe(404);
    // An earlier copy opens for the team, and no change names it any more.
    expect(await statusOf(files.link(PM, id, first.id))).toBe(201);
    expect(await statusOf(files.move(PM, id, first.id, "share"))).toBe(409);
    expect(await statusOf(files.tryAdd(PM, id, { title, replaces: first.id }))).toBe(409);

    await files.move(PM, id, second.id, "share");
    expect(await theirNow("Rain plan, again")).toMatchObject(idOf(second.id));
    expect(await theirNow(title)).toBeUndefined();

    expect(await statusOf(files.move(PM, id, second.id, "take-back"))).toBe(200);
    expect(await theirNow("Rain plan, again")).toBeUndefined();
    expect(await theirNow(title)).toBeUndefined();
    expect(await statusOf(files.move(PM, id, second.id, "take-back"))).toBe(409);
    const other = await files.tryAdd(PM, id, { type: "menu", title, replaces: second.id });
    expect(other.status).toBe(400);
  });

  it("takes a family's own file, which stays as it was sent, and tells whoever runs the wedding", async () => {
    const title = "Our side's guests";
    const sent = await files.tryTheirAdd(kiara.subject, id, { title });
    expect(sent.status, JSON.stringify(sent.body)).toBe(201);
    const own = await theirNow(title);
    expect(own).toMatchObject({ type: "guest_list", addedBy: "E2E-Files fil-k" });
    expect(titlesOf(await files.theirs(arjun, id))).toContain(title);
    const file = await fileNow(title);
    expect(file).toMatchObject({ byFamily: true, familyVersion: 1, addedBy: "E2E-Files fil-k" });
    const lead = await payments.suite.userId(PM);
    expect(await payments.heard(lead, id)).toContain("file.added");

    expect(await statusOf(files.move(PM, id, file.id, "take-back"))).toBe(409);
    const newer = { type: "guest_list", title, replaces: file.id };
    expect(await statusOf(files.tryAdd(PM, id, newer))).toBe(409);
    // Neither kind is theirs to send: AMPM's plans, and a programme it never made.
    for (const type of ["floor_plan", "calendar"]) {
      expect(await statusOf(files.tryTheirAdd(kiara.subject, id, { type }))).toBe(400);
    }
    const notes = Buffer.from("BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n");
    expect(await statusOf(files.tryTheirAdd(kiara.subject, id, {}, notes))).toBe(415);
  });

  it("opens the agreement and the guests for those they concern, and a plan for the whole team", async () => {
    const elsewhere = await payments.suite.wedding("Team");
    const creative = (await payments.suite.staff("fil-cd", "creative", elsewhere)).subject;
    const rsvp = (await payments.suite.staff("fil-rg", "rsvp_team", elsewhere)).subject;
    const contract = await files.add(FA, elsewhere, { type: "contract", title: "Terms" });
    const guests = await files.add(PM, elsewhere, { type: "guest_list", title: "Guests" });
    const plan = await files.add(creative, elsewhere, { title: "Stage" });
    const seen = async (subject: string) => titlesOf(await files.list(subject, elsewhere)).sort();
    expect(await seen(SA)).toEqual(["Guests", "Stage", "Terms"]);
    expect(await seen(FA)).toEqual(["Stage", "Terms"]);
    expect(await seen(rsvp)).toEqual(["Guests", "Stage"]);
    expect(await seen(creative)).toEqual(["Stage"]);
    for (const { id: fileId } of [contract, guests]) {
      expect(await statusOf(files.link(creative, elsewhere, fileId))).toBe(404);
      expect(await statusOf(files.move(creative, elsewhere, fileId, "share"))).toBe(404);
    }
    const mine = { type: "contract", title: "Mine" };
    expect(await statusOf(files.tryAdd(creative, elsewhere, mine))).toBe(403);
    expect(await statusOf(files.move(creative, elsewhere, plan.id, "share"))).toBe(403);
    expect(await statusOf(files.move(FA, elsewhere, plan.id, "share"))).toBe(403);
    expect(await statusOf(files.move(FA, elsewhere, contract.id, "share"))).toBe(200);
  });

  it("is taken off by whoever runs the wedding, every copy of it", async () => {
    const title = "Not this one";
    const first = await files.add(PM, id, { title });
    const second = await files.add(PM, id, { title, replaces: first.id });
    await files.move(PM, id, second.id, "share");
    const path = `/projects-admin/weddings/${id}/files/${second.id}`;
    expect((await payments.suite.call(FA, "delete", path)).status).toBe(403);
    expect((await payments.suite.call(PM, "delete", path)).status).toBe(200);
    expect(await theirNow(title)).toBeUndefined();
    for (const { id: gone } of [first, second]) {
      expect(await statusOf(files.link(PM, id, gone))).toBe(404);
    }
    expect(await payments.audit("document", first.id)).toEqual(["create", "delete"]);
  });

  it("stays when the wedding is closed as somebody takes it off", async () => {
    const { suite } = payments;
    const over = await suite.wedding("Closing now");
    const plan = await files.add(PM, over, { title: "The last plan" });
    const path = `/projects-admin/weddings/${over}/files/${plan.id}`;
    const res = await closedMeanwhile(suite.prisma, over, () => suite.call(PM, "delete", path));
    expect([res.status, messageOf(res)]).toEqual([409, "This wedding is closed"]);
    expect(await payments.audit("document", plan.id)).toEqual(["create"]);
  });

  it("is nobody else's: another family's, a stranger's on the team, or a demo's to add to", async () => {
    const plan = await files.add(PM, id, { title: "Ours alone" });
    await files.move(PM, id, plan.id, "share");
    const elsewhere = await payments.suite.wedding("Elsewhere");
    const stranger = await payments.suite.family("fil-s", elsewhere);
    expect(await statusOf(files.theirLink(stranger.subject, id, plan.id))).toBe(404);
    expect(await statusOf(files.theirLink(stranger.subject, elsewhere, plan.id))).toBe(404);
    expect(await statusOf(files.tryTheirAdd(stranger.subject, id))).toBe(404);
    expect(await statusOf(files.link(SA, elsewhere, plan.id))).toBe(404);
    expect(await statusOf(files.link(SA, id, NOBODY))).toBe(404);
    const outsider = (await payments.suite.staff("fil-out", "creative")).subject;
    for (const subject of [outsider, kiara.subject]) {
      expect([403, 404]).toContain(await statusOf(files.link(subject, id, plan.id)));
    }
    await restoreSampleWedding(payments.suite.prisma, new Date());
    expect(await statusOf(files.tryTheirAdd("local:demo", SAMPLE_WEDDING.id))).toBe(404);
    const sample = `/projects/weddings/${SAMPLE_WEDDING.id}/files`;
    expect((await payments.suite.call("local:demo", "get", sample)).status).toBe(200);
  });

  it("can be read and not added to while the wedding is on hold, and is gone with the switch", async () => {
    const paused = await payments.suite.wedding("Paused");
    const rhea = await payments.suite.family("fil-r", paused);
    const plan = await files.add(PM, paused);
    await files.move(PM, paused, plan.id, "share");
    const hold = { reason: "Dates", clientMessage: "We’ll be back soon." };
    const moved = await payments.suite.call(
      SA,
      "post",
      `/projects-admin/weddings/${paused}/hold`,
      hold,
    );
    expect(moved.status, JSON.stringify(moved.body)).toBeLessThan(300);
    expect(await statusOf(files.tryTheirAdd(rhea.subject, paused))).toBe(409);
    // AMPM works on: a hold stops the family's changes and none of its own.
    expect(await statusOf(files.tryAdd(PM, paused))).toBe(201);
    expect(await statusOf(files.theirLink(rhea.subject, paused, plan.id))).toBe(201);
    await payments.suite.switchTo(false);
    expect(await statusOf(files.theirLink(rhea.subject, paused, plan.id))).toBe(404);
    expect(await statusOf(files.link(PM, paused, plan.id))).toBe(404);
    await payments.suite.switchTo(true);
  });
});
