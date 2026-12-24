import type { ClientRequestNote, DesignPeople } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { newestOf, PM, SA, startDesigns, type DesignsSuite } from "./designs-suite.js";
import { NOBODY } from "./functions-suite.js";
import type { Login } from "./weddings-suite.js";

/** Who reads a wedding's designs, who works on them, and who hears of them (permission-matrix §5.9, D-336). */
describe("Who works on designs (e2e)", () => {
  let designs: DesignsSuite;
  let id: string;
  let kiara: Login;
  let vendors: Login;
  let guests: Login;

  beforeAll(async () => {
    designs = await startDesigns("E2E-DesignAccess");
    id = await designs.wedding("Access");
    kiara = await designs.approver("access-k", id);
    vendors = await designs.suite.staff("access-vc", "vendor_coordinator", id);
    guests = await designs.suite.staff("access-hl", "hospitality", id);
  });
  afterAll(async () => designs.suite.close());

  const heard = (recipientId: string, templateKey: string, projectId = id) =>
    designs.suite.prisma.notification.count({
      where: { recipientId, templateKey, entityId: projectId, channel: "in_app" },
    });
  const wanting = (title: string, ownerUserId: string) => ({
    title,
    category: "moodboard",
    ownerUserId,
  });

  it("lets the wedding's team read a design, and only three of them work on it", async () => {
    const design = await designs.begin(id, "Ours", { brief: "Between us" });
    for (const { subject } of [vendors, guests]) {
      expect(await designs.one(id, design.id, subject)).toMatchObject({ brief: "Between us" });
      const body = wanting("Mine", designs.cd.userId);
      expect((await designs.at(subject, "post", id, "", body)).status).toBe(403);
      const version = await designs.at(subject, "post", id, `/${design.id}/versions`, {});
      expect(version.status).toBe(403);
    }
    // The Project Manager works on designs and shares them, and deletes none (§5.9).
    const { versions } = await designs.ok(
      designs.at(PM, "post", id, `/${design.id}/versions`, { summary: "Mine" }),
    );
    const at = `/${design.id}/versions/${versions[0].id}`;
    expect((await designs.at(PM, "delete", id, at)).status).toBe(403);
    expect((await designs.at(PM, "delete", id, `/${design.id}`)).status).toBe(403);
    await designs.ok(designs.at(SA, "delete", id, `/${design.id}`));
  });

  it("answers as if there were none to anybody else", async () => {
    const design = await designs.begin(id, "Not theirs");
    const stranger = await designs.suite.staff("access-out", "creative");
    const others = [stranger.subject, "local:fa", "local:ht", kiara.subject, "local:demo"];
    for (const subject of others) {
      for (const path of ["", `/${design.id}`]) {
        expect((await designs.at(subject, "get", id, path)).status, subject + path).toBe(404);
      }
    }
    const elsewhere = await designs.wedding("Elsewhere");
    const { cd } = designs;
    expect((await designs.at(cd.subject, "get", elsewhere, `/${design.id}`)).status).toBe(404);
    expect((await designs.at(cd.subject, "get", id, `/${NOBODY}`)).status).toBe(404);
  });

  it("is not there while weddings are switched off", async () => {
    await designs.suite.switchTo(false);
    try {
      expect((await designs.at(SA, "get", id)).status).toBe(404);
    } finally {
      await designs.suite.switchTo(true);
    }
  });

  it("gives a design to somebody of the wedding who works on designs, and tells them", async () => {
    const pmId = await designs.suite.userId(PM);
    const { items }: DesignPeople = await designs.ok(
      designs.at(designs.cd.subject, "get", id, "/people"),
    );
    expect(items.map((person) => person.id).sort()).toEqual([designs.cd.userId, pmId].sort());
    for (const nobody of [vendors.userId, kiara.userId, NOBODY]) {
      const res = await designs.at(PM, "post", id, "", wanting("For nobody", nobody));
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].path).toBe("ownerUserId");
    }
    const before = await heard(designs.cd.userId, "design.given");
    const design = await designs.ok(
      designs.at(PM, "post", id, "", wanting("For her", designs.cd.userId)),
    );
    expect(await heard(designs.cd.userId, "design.given")).toBe(before + 1);
    // To herself she says nothing; to him she does.
    const mine = await heard(pmId, "design.given");
    await designs.ok(
      designs.at(designs.cd.subject, "patch", id, `/${design.id}`, { ownerUserId: pmId }),
    );
    expect(await heard(pmId, "design.given")).toBe(mine + 1);
    await designs.begin(id, "My own");
    expect(await heard(designs.cd.userId, "design.given")).toBe(before + 1);
  });

  it("keeps the team's notes on a version, tells whoever is in it, and no family", async () => {
    const design = await designs.begin(id, "Talked about");
    const versionId = newestOf(await designs.version(id, design.id)).id;
    const path = `/${design.id}/versions/${versionId}/notes`;
    const note: ClientRequestNote = await designs.ok(
      designs.at(vendors.subject, "post", id, path, { body: "The florist can do this" }),
    );
    expect(note).toMatchObject({ author: { id: vendors.userId } });
    expect(await heard(designs.cd.userId, "design.note")).toBe(1);
    await designs.ok(designs.at(designs.cd.subject, "post", id, path, { body: "Good" }));
    expect(await heard(vendors.userId, "design.note")).toBe(1);
    expect(await heard(designs.cd.userId, "design.note")).toBe(1);

    const { items } = await designs.ok(designs.at(guests.subject, "get", id, path));
    expect(items.map(({ body }: ClientRequestNote) => body)).toEqual([
      "The florist can do this",
      "Good",
    ]);
    expect(newestOf(await designs.one(id, design.id)).noteCount).toBe(2);
    const [listed] = (await designs.listed(id)).filter((item) => item.id === design.id);
    expect(listed?.current?.noteCount).toBe(2);
    expect((await designs.at(kiara.subject, "get", id, path)).status).toBe(404);
    // They stay the team's own once the family was asked about the version.
    await designs.picture(id, { designId: design.id, versionId });
    const shared = newestOf(
      await designs.ok(designs.share(id, { designId: design.id, versionId })),
    );
    const read = JSON.stringify(await designs.familyReads(kiara, shared.approvalId));
    expect(read).not.toMatch(/florist|brief|note/i);
  });

  it("tells whoever works on a design and runs the wedding what the family said", async () => {
    const wedding = await designs.wedding("Answers");
    const theirs = await designs.approver("access-a", wedding);
    const pmId = await designs.suite.userId(PM);
    const design = await designs.shown(wedding, "Answered");
    const { approvalId } = newestOf(design);
    expect(await heard(designs.cd.userId, "design.answered", wedding)).toBe(0);
    expect((await designs.answer(theirs, approvalId, { decision: "approved" })).status).toBe(200);
    for (const userId of [designs.cd.userId, pmId]) {
      expect(await heard(userId, "design.answered", wedding)).toBe(1);
    }
  });

  it("asks nobody to look at a design while the family has nobody to answer", async () => {
    const wedding = await designs.wedding("No family");
    const design = await designs.begin(wedding, "Too soon");
    const versionId = newestOf(await designs.version(wedding, design.id)).id;
    await designs.picture(wedding, { designId: design.id, versionId });
    expect((await designs.share(wedding, { designId: design.id, versionId })).status).toBe(409);
    expect((await designs.one(wedding, design.id)).status).toBe("in_progress");
  });
});
