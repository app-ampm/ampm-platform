import type { DesignDetail } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { newestOf, PM, SA, startDesigns, type DesignsSuite } from "./designs-suite.js";
import { auditsOf, messageOf } from "./functions-suite.js";
import type { Login } from "./weddings-suite.js";

const YES = { decision: "approved" };
const NO = { decision: "rejected", comment: "Not this one" };
const CHANGES = { decision: "revision_requested", comment: "More yellow, please" };

/** A wedding's designs, version by version, and what the family's answer does to them (TW-40, AC-09.1, D-336). */
describe("Designs (e2e)", () => {
  let designs: DesignsSuite;
  let id: string;
  let kiara: Login;

  beforeAll(async () => {
    designs = await startDesigns("E2E-Designs");
    id = await designs.wedding("Designs");
    kiara = await designs.approver("designs-k", id);
  });
  afterAll(async () => designs.suite.close());

  const send = (method: "post" | "patch" | "delete", path: string, body?: object) =>
    designs.at(designs.cd.subject, method, id, path, body);
  const say = async (design: DesignDetail, body: object) => {
    const res = await designs.answer(kiara, newestOf(design).approvalId, body);
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
  };
  const standing = async ({ id: designId }: Pick<DesignDetail, "id">) => {
    const { status, isShownToFamily, versions } = await designs.one(id, designId);
    return [status, isShownToFamily, versions.map((version) => version.status)];
  };

  it("begins with a brief, and works on one version at a time", async () => {
    const sangeet = await designs.functions.add(id);
    const brief = "Marigolds and mirrors";
    const design = await designs.begin(id, "The stage", { functionId: sangeet.id, brief });
    expect(design).toMatchObject({
      title: "The stage",
      category: "render",
      status: "briefing",
      brief,
      function: { id: sangeet.id, name: "Sangeet", typeKey: "sangeet" },
      owner: { id: designs.cd.userId },
      isShownToFamily: false,
      versions: [],
    });
    const { versions, status } = await designs.version(id, design.id, "Three arches");
    expect(status).toBe("in_progress");
    expect(versions).toMatchObject([
      { versionNumber: 1, status: "draft", summary: "Three arches", shared: null, pictures: [] },
    ]);
    expect((await send("post", `/${design.id}/versions`, {})).status).toBe(409);

    // A draft that goes gives its number back: nobody but the team saw it.
    const at = `/${design.id}/versions/${versions[0]?.id}`;
    const changed = await designs.ok(send("patch", at, { summary: "Two arches" }));
    expect(newestOf(changed).summary).toBe("Two arches");
    const without = await designs.ok(send("delete", at));
    expect(without).toMatchObject({ status: "briefing", versions: [] });
    expect(newestOf(await designs.version(id, design.id)).versionNumber).toBe(1);
  });

  it("AC-09.1: a version the family was shown can't be changed, and its number stays", async () => {
    const design = await designs.shown(id, "Fixed once shown");
    const version = newestOf(design);
    expect(design).toMatchObject({ status: "review", isShownToFamily: true });
    expect(version).toMatchObject({
      status: "shared",
      shared: { by: { id: designs.cd.userId } },
      answer: null,
      pictures: [{ scanStatus: "clean", thumbnailUrl: expect.stringContaining("/media/blob?") }],
    });
    expect(version.answerBy).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const at = `/${design.id}/versions/${version.id}`;
    const picture = `${at}/pictures/${version.pictures[0]?.id}`;
    const refused = await Promise.all([
      send("patch", at, { summary: "Other words" }),
      send("delete", at),
      send("post", `${at}/share`, {}),
      send("post", `${at}/pictures`, { mimeType: "image/jpeg", sizeBytes: 4 }),
      send("patch", picture, { caption: "Other" }),
      send("delete", picture),
      designs.upload(designs.cd.subject, `${id}/designs${picture}`),
    ]);
    expect(refused.map(({ status }) => status)).toEqual([409, 409, 409, 409, 409, 409, 409]);
    // Nor can the design go: it is put away instead.
    expect((await send("delete", `/${design.id}`)).status).toBe(409);
    expect(newestOf(await designs.version(id, design.id)).versionNumber).toBe(2);
  });

  it("asks the family about it, and keeps what they said", async () => {
    const first = await designs.shown(id, "Asked twice");
    const { approvalId, id: versionId } = newestOf(first);
    expect(await designs.familyReads(kiara, approvalId)).toMatchObject({
      title: "Asked twice",
      versionNumber: 1,
      amount: null,
      pictureUrl: expect.stringContaining("/media/blob?"),
    });
    expect(await designs.approval(approvalId)).toMatchObject({
      opens: { entityType: "design_item", entityId: first.id },
    });

    await say(first, CHANGES);
    expect(newestOf(await designs.one(id, first.id))).toMatchObject({
      status: "revision_requested",
      answer: { by: { id: kiara.userId }, comment: CHANGES.comment },
    });
    expect(await standing(first)).toEqual(["in_progress", true, ["revision_requested"]]);

    const second = await designs.shownAgain(id, first.id);
    expect(await standing(first)).toEqual(["review", true, ["shared", "superseded"]]);
    expect(await designs.approval(approvalId)).toMatchObject({ status: "superseded" });
    await say(second, NO);
    expect(await standing(first)).toEqual(["in_progress", true, ["rejected", "superseded"]]);

    const audits = await auditsOf(designs.suite, versionId);
    expect(audits.map(({ action }) => action)).toEqual(["create", "share", "update", "update"]);
  });

  it("keeps what they agreed to until they agree to the newer version", async () => {
    const first = await designs.shown(id, "Agreed, then better");
    await say(first, YES);
    expect(await standing(first)).toEqual(["approved", true, ["approved"]]);

    const second = await designs.shownAgain(id, first.id);
    expect(await standing(first)).toEqual(["review", true, ["shared", "approved"]]);
    await say(second, CHANGES);
    expect(await standing(first)).toEqual([
      "in_progress",
      true,
      ["revision_requested", "approved"],
    ]);

    const third = await designs.shownAgain(id, first.id);
    await say(third, YES);
    expect(await standing(first)).toEqual([
      "approved",
      true,
      ["approved", "superseded", "superseded"],
    ]);
    expect(await designs.approval(newestOf(first).approvalId)).toMatchObject({
      status: "superseded",
    });
  });

  it("replaces a version that waits, whose approval then takes no answer", async () => {
    const first = await designs.shown(id, "Changed our mind");
    await designs.shownAgain(id, first.id);
    expect(await standing(first)).toEqual(["review", true, ["shared", "superseded"]]);
    const late = await designs.answer(kiara, newestOf(first).approvalId, YES);
    expect(late.status).toBe(409);
  });

  it("takes a version back, and shows it to the family no more", async () => {
    const design = await designs.shown(id, "Taken back");
    const { id: versionId, approvalId } = newestOf(design);
    const back = await designs.ok(send("post", `/${design.id}/versions/${versionId}/withdraw`));
    expect(back).toMatchObject({ status: "in_progress", isShownToFamily: false });
    expect(newestOf(back).status).toBe("withdrawn");
    expect((await designs.answer(kiara, approvalId, YES)).status).toBe(409);
    expect(await designs.approval(approvalId)).toMatchObject({ status: "superseded" });
    const again = await send("post", `/${design.id}/versions/${versionId}/withdraw`);
    expect(again.status).toBe(409);
    const media = await designs.suite.prisma.mediaAsset.findMany({ where: { ownerId: versionId } });
    expect(media.map(({ visibility }) => visibility)).toEqual(["internal"]);
  });

  it("puts a design away with its question, and brings it back to where it was", async () => {
    const design = await designs.shown(id, "Put away");
    await say(design, YES);
    const waiting = await designs.shownAgain(id, design.id);
    const away = await designs.ok(send("post", `/${design.id}/archive`));
    expect(away).toMatchObject({ status: "archived", isShownToFamily: false });
    expect((await designs.answer(kiara, newestOf(waiting).approvalId, YES)).status).toBe(409);
    expect((await designs.familyReads(kiara, newestOf(design).approvalId)).pictureUrl).toBeNull();
    const refused = [
      await send("post", `/${design.id}/archive`),
      await send("post", `/${design.id}/versions`, {}),
      await send("patch", `/${design.id}`, { title: "Other" }),
    ];
    expect(refused.map(({ status }) => status)).toEqual([409, 409, 409]);

    await designs.ok(send("post", `/${design.id}/restore`));
    expect(await standing(design)).toEqual(["approved", true, ["withdrawn", "approved"]]);
    expect((await send("post", `/${design.id}/restore`)).status).toBe(409);
  });

  it("lists those with the family first, and those put away last", async () => {
    const other = await designs.wedding("Order");
    await designs.approver("designs-order", other);
    const make = (title: string) => designs.shown(other, title);
    const [first, away] = [await make("Waits longest"), await make("Away")];
    await make("Waits too");
    await designs.begin(other, "Only a brief");
    await designs.ok(designs.at(SA, "post", other, `/${away.id}/archive`));
    const listed = await designs.listed(other);
    expect(listed.map(({ title }) => title)).toEqual([
      "Waits longest",
      "Waits too",
      "Only a brief",
      "Away",
    ]);
    expect(listed[0]).toMatchObject({
      id: first.id,
      current: { versionNumber: 1, cover: { webUrl: expect.stringContaining("/media/blob?") } },
    });
    expect(listed[2]?.current).toBeNull();
  });

  it("of two answers and changes at once, keeps the one that came first", async () => {
    const design = await designs.shown(id, "At once");
    const { id: versionId } = newestOf(design);
    const results = await Promise.all([
      designs.answer(kiara, newestOf(design).approvalId, YES),
      send("post", `/${design.id}/versions/${versionId}/withdraw`),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 409]);
    const after = await designs.one(id, design.id);
    expect([after.status, newestOf(after).status]).toEqual(
      results[0]?.status === 200 ? ["approved", "approved"] : ["in_progress", "withdrawn"],
    );

    const { id: designId } = await designs.begin(id, "Two drafts at once");
    const drafts = await Promise.all(
      [1, 2].map(() => send("post", `/${designId}/versions`, { summary: "Mine" })),
    );
    expect(drafts.map((res) => res.status).sort()).toEqual([201, 409]);
  });

  it("deletes a design the family never saw, with its draft and pictures", async () => {
    const design = await designs.begin(id, "By mistake");
    const versionId = newestOf(await designs.version(id, design.id)).id;
    const picture = await designs.picture(id, { designId: design.id, versionId });
    expect(await designs.ok(send("delete", `/${design.id}`))).toEqual({ id: design.id });
    expect((await send("patch", `/${design.id}`, { title: "Back" })).status).toBe(404);
    const row = await designs.suite.prisma.mediaAsset.findUniqueOrThrow({
      where: { id: picture.id },
    });
    expect(row.deletedAt).not.toBeNull();
  });

  it("refuses a design for a function that is off, and says so", async () => {
    const off = await designs.functions.add(id, { name: "Off" });
    const design = await designs.begin(id, "For nothing", { functionId: off.id });
    const versionId = newestOf(await designs.version(id, design.id)).id;
    await designs.picture(id, { designId: design.id, versionId });
    await designs.ok(designs.functions.at(PM, "post", id, `/${off.id}/cancel`));
    const refused = await designs.share(id, { designId: design.id, versionId });
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toBe("Off is cancelled, so its design can’t be shared");
    const extra = { title: "Again", category: "render", ownerUserId: designs.cd.userId };
    expect((await send("post", "", { ...extra, functionId: off.id })).status).toBe(400);
  });
});
