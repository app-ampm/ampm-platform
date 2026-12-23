import {
  designThreads,
  type DesignComment,
  type DesignCommentPage,
  type DesignDetail,
} from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { newestOf, PM, SA, startDesigns, type DesignsSuite } from "./designs-suite.js";
import { NOBODY } from "./functions-suite.js";
import type { Login } from "./weddings-suite.js";

/**
 * What a family and AMPM say to each other about a design, some of it pinned to a picture (CP-29, TW-40, AC-09.5,
 * D-337; permission-matrix §5.9 and §6).
 */
describe("The conversation about a design (e2e)", () => {
  let designs: DesignsSuite;
  let id: string;
  let kiara: Login;
  let asha: Login;

  beforeAll(async () => {
    designs = await startDesigns("E2E-DesignTalk");
    id = await designs.wedding("Talk");
    kiara = await designs.approver("talk-k", id);
    asha = await designs.suite.family("talk-a", id);
  });
  afterAll(async () => designs.suite.close());

  const pathOf = (design: DesignDetail) => `/${design.id}/versions/${newestOf(design).id}/comments`;
  const theirs = (who: Login, design: DesignDetail, body?: object) =>
    designs.own(who, body ? "post" : "get", id, pathOf(design), body);
  const ours = (subject: string, design: DesignDetail, body?: object) =>
    designs.at(subject, body ? "post" : "get", id, pathOf(design), body);
  const pinOn = (design: DesignDetail, x = 0.25, y = 0.75) => ({
    pictureId: newestOf(design).pictures[0]?.id ?? NOBODY,
    x,
    y,
  });
  const waiting = async (subject: string, design: DesignDetail) =>
    (await designs.listed(id, subject)).find((item) => item.id === design.id)?.unansweredCount;

  it("AC-09.5: keeps a pin where it was put, and never shows the family what the team says", async () => {
    const design = await designs.shown(id, "Pinned");
    const pin = pinOn(design, 0.3125, 1);
    const asked: DesignComment = await designs.ok(
      theirs(asha, design, { body: "Could this be lower?", pin }),
    );
    expect(asked).toMatchObject({ pin, replyTo: null, author: { side: "client" } });

    const notes = pathOf(design).replace("comments", "notes");
    const note = { body: "They will not pay for a lower one" };
    await designs.ok(designs.at(designs.cd.subject, "post", id, notes, note));
    const reply = { body: "Yes, by a hand.", replyTo: asked.id };
    await designs.ok(ours(designs.cd.subject, design, reply));

    const page: DesignCommentPage = await designs.ok(theirs(asha, design));
    expect(designThreads(page.items)).toMatchObject([
      { number: 1, comment: { pin }, replies: [{ body: "Yes, by a hand.", pin: null }] },
    ]);
    const reads = [designs.own(asha, "get", id, `/${design.id}`), designs.own(asha, "get", id)];
    const said = JSON.stringify([page, ...(await Promise.all(reads)).map(({ body }) => body)]);
    expect(said).not.toContain("not pay");
    expect(said).not.toContain("isInternal");
    expect((await ours(SA, design)).body.data).toEqual(page);
  });

  it("counts what AMPM has still to answer, comment by comment", async () => {
    const design = await designs.shown(id, "Counted");
    const { cd } = designs;
    const first: DesignComment = await designs.ok(theirs(kiara, design, { body: "One" }));
    await designs.ok(theirs(asha, design, { body: "Two", pin: pinOn(design) }));
    expect(await waiting(PM, design)).toBe(2);
    const answer: DesignComment = await designs.ok(
      ours(cd.subject, design, { body: "Yes", replyTo: first.id }),
    );
    expect(await waiting(cd.subject, design)).toBe(1);
    // A reply to a reply stands under the same comment, and it is AMPM's turn again.
    const again: DesignComment = await designs.ok(
      theirs(kiara, design, { body: "And the lights?", replyTo: answer.id }),
    );
    expect(again.replyTo).toBe(first.id);
    expect((await designs.one(id, design.id)).unansweredCount).toBe(2);

    // What they wrote still waits while the next version is being made, and goes with the version it is about.
    await designs.version(id, design.id);
    expect(await waiting(PM, design)).toBe(2);
  });

  it("tells each side of the other, and of several comments at once only of the first", async () => {
    const project = await designs.wedding("Notices");
    const lena = await designs.approver("notices-l", project);
    const omar = await designs.suite.family("notices-o", project);
    const design = await designs.shown(project, "Heard");
    const at = pathOf(design);
    const { cd } = designs;
    for (const body of ["One", "Two", "Three"]) {
      await designs.ok(designs.own(omar, "post", project, at, { body }));
    }
    const pm = await designs.suite.userId(PM);
    expect(await designs.heard(cd.userId, "design.written", project)).toBe(1);
    expect(await designs.heard(pm, "design.written", project)).toBe(1);
    await designs.ok(designs.at(cd.subject, "post", project, at, { body: "All three, yes" }));
    await designs.ok(designs.at(PM, "post", project, at, { body: "And thank you" }));
    // Whoever may answer hears, and whoever wrote; nobody of the family who has done neither.
    const quiet = await designs.suite.family("notices-q", project);
    await designs.ok(designs.at(PM, "post", project, at, { body: "One more" }));
    expect(await designs.heard(lena.userId, "design.message", design.id)).toBe(1);
    expect(await designs.heard(omar.userId, "design.message", design.id)).toBe(1);
    expect(await designs.heard(quiet.userId, "design.message", design.id)).toBe(0);
  });

  it("is the family's and the designers', and absent for the rest of the team", async () => {
    const design = await designs.shown(id, "Private");
    await designs.ok(theirs(kiara, design, { body: "Between us" }));
    const { suite } = designs;
    const vendors = await suite.staff("talk-vc", "vendor_coordinator", id);
    const guests = await suite.staff("talk-hl", "hospitality", id);
    const outside = await suite.staff("talk-out", "creative");
    // The first two read the wedding's designs, and not what is said with the family about them.
    expect(await waiting(vendors.subject, design)).toBe(0);
    for (const subject of [vendors.subject, guests.subject, outside.subject, "local:fa"]) {
      expect((await ours(subject, design)).status, subject).toBe(404);
      expect((await ours(subject, design, { body: "Hello" })).status, subject).toBe(404);
    }
    const elsewhere = await designs.wedding("Elsewhere");
    const stranger = await designs.approver("talk-s", elsewhere);
    for (const who of [stranger, designs.cd]) {
      expect((await theirs(who, design)).status, who.subject).toBe(404);
      expect((await theirs(who, design, { body: "Hello" })).status, who.subject).toBe(404);
    }
  });

  it("points only at a picture of that version, inside it, and answers only what is in it", async () => {
    const design = await designs.shown(id, "Strict");
    const other = await designs.shown(id, "Other");
    const comment: DesignComment = await designs.ok(theirs(kiara, other, { body: "Elsewhere" }));
    const noteAt = pathOf(design).replace("comments", "notes");
    const note = await designs.ok(
      designs.at(designs.cd.subject, "post", id, noteAt, { body: "Ours alone" }),
    );
    const wrong = [
      { pin: pinOn(other) },
      { pin: pinOn(design, 1.01) },
      { pin: pinOn(design, 0.5, -0.1) },
      { replyTo: comment.id },
      { replyTo: note.id },
      { replyTo: NOBODY },
      { body: "   " },
      { isInternal: true },
    ];
    for (const part of wrong) {
      const res = await theirs(kiara, design, { body: "Here", ...part });
      expect(res.status, JSON.stringify(part)).toBe(400);
    }
    // A note is refused as one that was never there is.
    const say = (replyTo: string) => theirs(kiara, design, { body: "Here", replyTo });
    expect((await say(note.id)).body.error.details).toEqual((await say(NOBODY)).body.error.details);
    expect((await designs.ok(theirs(kiara, design))).items).toEqual([]);
  });

  it("is over for a version once a newer one is shown, though it can still be read", async () => {
    const design = await designs.shown(id, "Over");
    await designs.ok(theirs(kiara, design, { body: "On the first" }));
    const next = await designs.shownAgain(id, design.id);
    expect((await theirs(kiara, design, { body: "Too late" })).status).toBe(409);
    expect((await ours(PM, design, { body: "Too late" })).status).toBe(409);
    expect((await designs.ok(theirs(kiara, design))).items).toHaveLength(1);
    expect((await designs.ok(theirs(kiara, next))).items).toEqual([]);
    expect(await waiting(PM, design)).toBe(0);

    // Before the family is shown a version there is nothing to say about it.
    const draft = await designs.version(id, design.id);
    expect((await ours(PM, draft, { body: "Too early" })).status).toBe(409);
    expect((await theirs(kiara, draft)).status).toBe(404);
  });
});
