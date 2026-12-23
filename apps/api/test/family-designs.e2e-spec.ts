import type { ClientDesignDetail, ClientDesignList } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { newestOf, SA, startDesigns, type DesignsSuite } from "./designs-suite.js";
import { NOBODY } from "./functions-suite.js";
import { WEDDINGS, type Login } from "./weddings-suite.js";

/**
 * What a family reads of its designs (CP-28, CP-29, AC-09.1, D-337; permission-matrix §6): the versions it was shown,
 * and nothing that is the team's own.
 */
describe("The family's designs (e2e)", () => {
  let designs: DesignsSuite;
  let id: string;
  let kiara: Login;
  let asha: Login;

  beforeAll(async () => {
    designs = await startDesigns("E2E-FamilyDesigns");
    id = await designs.wedding("Family");
    kiara = await designs.approver("family-k", id);
    asha = await designs.suite.family("family-a", id);
  });
  afterAll(async () => designs.suite.close());

  const read = (designId: string, who = kiara): Promise<ClientDesignDetail> =>
    designs.ok(designs.own(who, "get", id, `/${designId}`));
  const listed = async (who = kiara): Promise<ClientDesignList["items"]> =>
    (await designs.ok(designs.own(who, "get", id))).items;
  const approvalOf = (design: Parameters<typeof newestOf>[0]) => newestOf(design).approvalId;

  it("AC-09.1: reads what they were shown, and never a draft, a brief or who works on it", async () => {
    const design = await designs.begin(id, "Sangeet", { brief: "Keep under what we said" });
    expect((await designs.own(kiara, "get", id, `/${design.id}`)).status).toBe(404);
    const first = await designs.shownAgain(id, design.id);
    await designs.version(id, design.id, "Not ready for them");

    const theirs = await read(design.id);
    expect(theirs).toMatchObject({
      title: "Sangeet",
      category: "render",
      standing: "waiting",
      function: null,
      approval: { status: "submitted", canDecide: true, recordId: newestOf(first).id },
    });
    expect(theirs.versions).toHaveLength(1);
    expect(theirs.versions[0]).toMatchObject({
      versionNumber: 1,
      status: "shared",
      canComment: true,
      answer: null,
      shared: { by: { id: designs.cd.userId } },
    });
    expect(theirs.versions[0]?.pictures[0]?.webUrl).toContain("sig=");
    const said = JSON.stringify([theirs, await listed()]);
    for (const word of ["brief", "Keep under", "noteCount", "owner", "Not ready", "draft"]) {
      expect(said, word).not.toContain(word);
    }
  });

  it("reads a replaced version beside the one that took its place, and says nothing on it", async () => {
    const design = await designs.shown(id, "Twice");
    const asks = { decision: "revision_requested", comment: "Warmer light" };
    expect((await designs.answer(kiara, approvalOf(design), asks)).status).toBe(200);
    expect(await read(design.id)).toMatchObject({
      standing: "in_progress",
      versions: [{ status: "revision_requested", answer: { comment: "Warmer light" } }],
    });
    await designs.shownAgain(id, design.id);
    const { versions, standing } = await read(design.id);
    expect(standing).toBe("waiting");
    expect(
      versions.map(({ versionNumber, status, canComment }) => [versionNumber, status, canComment]),
    ).toEqual([
      [2, "shared", true],
      [1, "superseded", false],
    ]);
    expect(versions[1]?.answer).toMatchObject({ by: { id: kiara.userId } });
    expect(versions[1]?.pictures).toHaveLength(1);
  });

  it("does not say that a next version is being made of what they agreed to", async () => {
    const design = await designs.shown(id, "Settled");
    await designs.ok(designs.answer(kiara, approvalOf(design), { decision: "approved" }));
    const before = await read(design.id);
    await designs.version(id, design.id, "Another try");
    expect((await designs.one(id, design.id)).status).toBe("in_progress");
    const after = await read(design.id);
    expect(after).toMatchObject({ standing: "approved", changedAt: before.changedAt });
    expect(after.versions).toHaveLength(1);
  });

  it("loses what AMPM took back or put away, and gets it again when it returns", async () => {
    const taken = await designs.shown(id, "Taken back");
    const at = `/${taken.id}/versions/${newestOf(taken).id}`;
    await designs.ok(designs.at(designs.cd.subject, "post", id, `${at}/withdraw`, {}));
    const away = await designs.shown(id, "Away");
    await designs.ok(designs.answer(kiara, approvalOf(away), { decision: "approved" }));
    await designs.ok(designs.at(SA, "post", id, `/${away.id}/archive`, {}));
    for (const design of [taken, away]) {
      const comments = `/${design.id}/versions/${newestOf(design).id}/comments`;
      for (const path of [`/${design.id}`, comments]) {
        expect((await designs.own(kiara, "get", id, path)).status, path).toBe(404);
      }
    }
    const titles = (await listed()).map(({ title }) => title);
    expect(titles).not.toContain("Taken back");
    expect(titles).not.toContain("Away");
    await designs.ok(designs.at(SA, "post", id, `/${away.id}/restore`, {}));
    expect(await read(away.id)).toMatchObject({ standing: "approved" });
  });

  it("lists those that wait for them first, the soonest at the top", async () => {
    const project = await designs.wedding("Order");
    const lena = await designs.approver("order-l", project);
    const later = await designs.shown(project, "Later");
    const soon = await designs.begin(project, "Soon");
    const { id: versionId } = newestOf(await designs.version(project, soon.id));
    await designs.picture(project, { designId: soon.id, versionId });
    const answerBy = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const share = `/${soon.id}/versions/${versionId}/share`;
    await designs.ok(designs.at(designs.cd.subject, "post", project, share, { answerBy }));
    const done = await designs.shown(project, "Done");
    await designs.ok(designs.answer(lena, approvalOf(done), { decision: "approved" }));

    const { items }: ClientDesignList = await designs.ok(designs.own(lena, "get", project));
    expect(items.map(({ title, standing }) => [title, standing])).toEqual([
      ["Soon", "waiting"],
      ["Later", "waiting"],
      ["Done", "approved"],
    ]);
    expect(items[0]?.current).toMatchObject({ answerBy, versionNumber: 1 });
    expect(items[0]?.current.cover?.thumbnailUrl).toContain("sig=");
    expect(later.status).toBe("review");
  });

  it("is read by everyone on the wedding, and is absent for everybody else", async () => {
    const design = await designs.shown(id, "Whose");
    expect((await read(design.id, asha)).approval).toMatchObject({ canDecide: false });
    const elsewhere = await designs.wedding("Another");
    const stranger = await designs.approver("family-s", elsewhere);
    const others = [stranger, designs.cd, { subject: "local:demo", userId: "" }];
    for (const who of others) {
      for (const path of ["", `/${design.id}`]) {
        expect((await designs.own(who, "get", id, path)).status, who.subject + path).toBe(404);
      }
    }
    expect((await designs.own(stranger, "get", elsewhere, `/${design.id}`)).status).toBe(404);
    expect((await designs.own(kiara, "get", id, `/${NOBODY}`)).status).toBe(404);
  });

  it("is still read while the wedding is on hold, and the family writes nothing then", async () => {
    const project = await designs.wedding("Held");
    const mira = await designs.approver("held-m", project);
    const design = await designs.shown(project, "Waiting");
    await designs.ok(
      designs.suite.call(SA, "post", `${WEDDINGS}/${project}/hold`, { reason: "A death" }),
    );
    const path = `/${design.id}`;
    const theirs: ClientDesignDetail = await designs.ok(designs.own(mira, "get", project, path));
    expect(theirs.versions[0]?.canComment).toBe(false);
    const comments = `${path}/versions/${newestOf(design).id}/comments`;
    const body = { body: "Are you there?" };
    expect((await designs.own(mira, "post", project, comments, body)).status).toBe(409);
  });

  it("is not there while weddings are switched off", async () => {
    await designs.suite.switchTo(false);
    try {
      expect((await designs.own(kiara, "get", id)).status).toBe(404);
    } finally {
      await designs.suite.switchTo(true);
    }
  });
});
