import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { newestOf as newestDesign, PM } from "./designs-suite.js";
import { auditsOf, messageOf } from "./functions-suite.js";
import {
  EVERYONE,
  newestOf,
  startInvitations,
  type InvitationsSuite,
} from "./invitations-suite.js";
import type { Login } from "./weddings-suite.js";

const YES = { decision: "approved" };

/** The pictures of an invitation: its own, and those it begins with (AC-09.7, GP-20, D-338). */
describe("Pictures of an invitation (e2e)", () => {
  let invitations: InvitationsSuite;
  let id: string;
  let kiara: Login;
  let cd: string;

  beforeAll(async () => {
    invitations = await startInvitations("E2E-InvitationPictures");
    cd = invitations.designs.cd.subject;
    id = await invitations.designs.wedding("Pictures");
    kiara = await invitations.designs.approver("cards-k", id);
  });
  afterAll(async () => invitations.designs.suite.close());

  const ok: InvitationsSuite["designs"]["ok"] = (sent) => invitations.designs.ok(sent);
  const captions = async (invitationId: string) =>
    newestOf(await invitations.one(id, invitationId)).pictures.map(({ caption }) => caption);

  it("shows the family every picture with the words, once AMPM may use each", async () => {
    const { id: invitationId } = await invitations.begin(id, "With cards");
    const next = await invitations.version(id, invitationId, { words: EVERYONE });
    const at = { invitationId, versionId: newestOf(next).id };
    const front = await invitations.picture(id, at);
    expect(front).toMatchObject({ scanStatus: "clean", rightsStatus: "owned" });
    const path = `/${invitationId}/versions/${at.versionId}/pictures/${front.id}`;
    await ok(invitations.at(cd, "patch", id, path, { rightsStatus: "consent_required" }));
    const refused = await invitations.share(id, at);
    expect([refused.status, messageOf(refused)]).toEqual([
      409,
      "Say that AMPM may use each picture first",
    ]);
    await ok(invitations.at(PM, "patch", id, path, { rightsStatus: "owned" }));
    await ok(invitations.share(id, at));
    const { versions } = await ok(invitations.own(kiara, id, `/${invitationId}`));
    expect(versions[0].pictures).toMatchObject([{ id: front.id, caption: "The front" }]);
  });

  it("begins the next version with the pictures of the one before, each its own from then on", async () => {
    const { id: invitationId } = await invitations.begin(id, "Again");
    const nothing = { picturesFrom: "version_before" };
    const path = `/${invitationId}/versions`;
    expect((await invitations.at(cd, "post", id, path, nothing)).status).toBe(409);
    const first = newestOf(await invitations.version(id, invitationId, { words: EVERYONE }));
    const at = { invitationId, versionId: first.id };
    for (const caption of ["The front", "The back"]) await invitations.picture(id, at, caption);
    await ok(invitations.share(id, at));

    const second = await invitations.version(id, invitationId, nothing);
    expect(await captions(invitationId)).toEqual(["The front", "The back"]);
    const [front, back] = newestOf(second).pictures;
    const ids = second.versions[1]?.pictures.map((picture) => picture.id);
    expect(ids).not.toContain(front?.id);
    const its = `/${invitationId}/versions/${newestOf(second).id}`;
    await ok(invitations.at(cd, "delete", id, `${its}/pictures/${front?.id}`));
    // What the family was shown keeps both, and the file is still there.
    const { versions } = await ok(invitations.own(kiara, id, `/${invitationId}`));
    expect(versions[0].pictures).toHaveLength(2);
    const { httpServer } = { httpServer: invitations.designs.suite.app.getHttpServer() };
    for (const link of [versions[0].pictures[0].webUrl, back?.webUrl ?? ""]) {
      expect((await request(httpServer).get(link)).status).toBe(200);
    }
    // The family sees none of the version that is being made.
    const { prisma } = invitations.designs.suite;
    const copied = await prisma.mediaAsset.findUniqueOrThrow({ where: { id: back?.id ?? "" } });
    expect(copied).toMatchObject({ visibility: "internal", ownerType: "invitation_version" });
    const audits = await auditsOf(invitations.designs.suite, newestOf(second).id);
    expect(audits[0]).toMatchObject({ afterJson: { pictureCount: 2 } });
  });

  it("is drawn as one of the wedding's designs, and begins with the version they agreed to", async () => {
    const { designs } = invitations;
    const card = await designs.begin(id, "The card", { category: "invitation" });
    const suite = await invitations.begin(id, "As designed", { designId: card.id });
    expect(suite.design).toEqual({ id: card.id, title: "The card", isAgreed: false });
    const path = `/${suite.id}/versions`;
    const early = await invitations.at(cd, "post", id, path, { picturesFrom: "design" });
    expect([early.status, messageOf(early)]).toEqual([
      409,
      "The family hasn’t agreed to a version of its design yet",
    ]);
    const shown = await designs.shownAgain(id, card.id);
    await designs.ok(designs.answer(kiara, newestDesign(shown).approvalId, YES));
    expect((await invitations.one(id, suite.id)).design).toMatchObject({ isAgreed: true });
    await invitations.version(id, suite.id, { picturesFrom: "design" });
    expect(await captions(suite.id)).toHaveLength(1);

    const elsewhere = await designs.wedding("Elsewhere");
    const theirs = await designs.begin(elsewhere, "Not ours");
    await designs.ok(designs.at(cd, "post", id, `/${card.id}/archive`, {}));
    for (const designId of [theirs.id, card.id]) {
      const body = { title: "No", type: "invitation", channels: ["print"], designId };
      const res = await invitations.at(cd, "post", id, "", body);
      expect(res.status).toBe(400);
      expect(res.body.error.details[0].path).toBe("designId");
    }
    // One that was put away since keeps its name on the invitation, and gives no pictures.
    expect((await invitations.one(id, suite.id)).design).toMatchObject({ isAgreed: false });
  });
});
