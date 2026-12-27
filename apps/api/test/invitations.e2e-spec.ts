import type { InvitationDetail } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { SA } from "./designs-suite.js";
import { auditsOf, messageOf } from "./functions-suite.js";
import {
  EACH_SIDE,
  EVERYONE,
  newestOf,
  startInvitations,
  type InvitationsSuite,
} from "./invitations-suite.js";
import type { Login } from "./weddings-suite.js";

const YES = { decision: "approved" };
const CHANGES = { decision: "revision_requested", comment: "Our grandmother’s name is missing" };

/** What a wedding's guests will be sent, version by version, up to the family's yes (TW-41, AC-09.7, D-338). */
describe("Invitations (e2e)", () => {
  let invitations: InvitationsSuite;
  let id: string;
  let kiara: Login;
  let cd: string;

  beforeAll(async () => {
    invitations = await startInvitations("E2E-Invitations");
    const { designs } = invitations;
    cd = designs.cd.subject;
    id = await designs.wedding("Invitations");
    kiara = await designs.approver("invitations-k", id);
  });
  afterAll(async () => invitations.designs.suite.close());

  const ok: InvitationsSuite["designs"]["ok"] = (sent) => invitations.designs.ok(sent);
  const send = (method: "post" | "patch" | "delete", path: string, body?: object, who = cd) =>
    invitations.at(who, method, id, path, body);
  const say = async (invitation: InvitationDetail, body: object) => {
    const { approvalId } = newestOf(invitation);
    const res = await invitations.designs.answer(kiara, approvalId, body);
    expect(res.status, JSON.stringify(res.body)).toBeLessThan(300);
  };
  const standing = async ({ id: invitationId }: Pick<InvitationDetail, "id">) => {
    const { status, isShownToFamily, versions } = await invitations.one(id, invitationId);
    return [status, isShownToFamily, versions.map((version) => version.status)];
  };

  it("begins with nothing in it, and keeps one version in the making", async () => {
    const suite = await invitations.begin(id, "The suite", { channels: ["whatsapp", "print"] });
    expect(suite).toMatchObject({
      type: "invitation",
      channels: ["whatsapp", "print"],
      design: null,
      status: "draft",
      isShownToFamily: false,
      versions: [],
    });
    const { versions } = await invitations.version(id, suite.id, { summary: "Gold on ivory" });
    expect(versions).toMatchObject([
      { versionNumber: 1, status: "draft", summary: "Gold on ivory", words: [], pictures: [] },
    ]);
    expect((await send("post", `/${suite.id}/versions`, {})).status).toBe(409);

    const at = `/${suite.id}/versions/${versions[0]?.id}`;
    expect(newestOf(await ok(send("patch", at, { words: EACH_SIDE })))).toMatchObject({
      words: EACH_SIDE,
      summary: "Gold on ivory",
    });
    // One text for everyone takes the place of the two.
    expect(newestOf(await ok(send("patch", at, { words: EVERYONE }))).words).toEqual(EVERYONE);
    const without = await ok(send("delete", at, undefined, SA));
    expect(without).toMatchObject({ status: "draft", versions: [] });
    expect(newestOf(await invitations.version(id, suite.id)).versionNumber).toBe(1);
  });

  it("goes to the family once everyone is written to, with or without a picture", async () => {
    const suite = await invitations.begin(id, "Not whole yet");
    const words = EACH_SIDE.slice(0, 1);
    const versionId = newestOf(await invitations.version(id, suite.id, { words })).id;
    const at = { invitationId: suite.id, versionId };
    const refused = await invitations.share(id, at);
    expect(refused.status).toBe(409);
    expect(messageOf(refused)).toContain("one for each side");
    await ok(send("patch", `/${suite.id}/versions/${versionId}`, { words: EACH_SIDE }));
    const shared = await ok(invitations.share(id, at));
    expect(shared).toMatchObject({ status: "review", isShownToFamily: true });
    expect(newestOf(shared)).toMatchObject({ status: "shared", pictures: [], words: EACH_SIDE });
  });

  it("can't be changed once the family was shown it", async () => {
    const suite = await invitations.shown(id, "Fixed once shown");
    const at = `/${suite.id}/versions/${newestOf(suite).id}`;
    const refused = await Promise.all([
      send("patch", at, { words: EACH_SIDE }),
      send("delete", at, undefined, SA),
      send("post", `${at}/share`, {}),
      send("post", `${at}/pictures`, { mimeType: "image/jpeg", sizeBytes: 4 }),
      send("delete", `/${suite.id}`, undefined, SA),
    ]);
    expect(refused.map(({ status }) => status)).toEqual([409, 409, 409, 409, 409]);
  });

  it("AC-09.7: a yes makes it approved, and sends nothing to anybody", async () => {
    const { prisma } = invitations.designs.suite;
    const first = await invitations.shown(id, "Agreed to", EACH_SIDE);
    const { approvalId, id: versionId } = newestOf(first);
    expect(await invitations.designs.familyReads(kiara, approvalId)).toMatchObject({
      title: "Agreed to",
      versionNumber: 1,
      amount: null,
      pictureUrl: null,
    });
    expect(await invitations.designs.approval(approvalId)).toMatchObject({
      opens: { entityType: "invitation", entityId: first.id },
    });
    await say(first, YES);
    expect(await standing(first)).toEqual(["approved", true, ["approved"]]);
    const said = await auditsOf(invitations.designs.suite, versionId);
    expect(said.map(({ action }) => action)).toEqual(["create", "share", "approve"]);
    // The family hears that it was asked, and nobody hears anything else in the invitation's name.
    const told = await prisma.notification.findMany({
      where: { entityId: { in: [first.id, versionId] } },
      select: { templateKey: true, recipientId: true },
    });
    expect(new Set(told.map(({ templateKey }) => templateKey))).toEqual(
      new Set(["approval.requested"]),
    );
    expect(told.every(({ recipientId }) => recipientId === kiara.userId)).toBe(true);
    // Nor is any guest's link made for it.
    expect(await prisma.rsvpToken.count({ where: { projectId: id } })).toBe(0);
  });

  it("keeps what they agreed to until they agree to the newer version", async () => {
    const first = await invitations.shown(id, "Agreed, then better");
    await say(first, YES);
    const second = await invitations.shownAgain(id, first.id, EACH_SIDE);
    expect(await standing(first)).toEqual(["review", true, ["shared", "approved"]]);
    await say(second, CHANGES);
    const asked = ["revision_requested", "approved"];
    expect(await standing(first)).toEqual(["draft", true, asked]);
    expect(newestOf(await invitations.one(id, first.id)).answer).toMatchObject({
      by: { id: kiara.userId },
      comment: CHANGES.comment,
    });
    await say(await invitations.shownAgain(id, first.id), YES);
    const over = ["approved", "superseded", "superseded"];
    expect(await standing(first)).toEqual(["approved", true, over]);
  });

  it("takes a version back, and is put away and brought back with what they saw", async () => {
    const first = await invitations.shown(id, "Away and back");
    await say(first, YES);
    const second = await invitations.shownAgain(id, first.id);
    const { id: versionId, approvalId } = newestOf(second);
    const taken = await ok(send("post", `/${first.id}/versions/${versionId}/withdraw`, {}));
    expect(taken.status).toBe("approved");
    expect(await invitations.designs.approval(approvalId)).toMatchObject({ status: "superseded" });
    expect((await send("post", `/${first.id}/versions/${versionId}/withdraw`, {})).status).toBe(
      409,
    );
    await ok(send("post", `/${first.id}/close`, {}));
    expect(await standing(first)).toEqual(["closed", false, ["withdrawn", "approved"]]);
    const refused = await Promise.all([
      send("post", `/${first.id}/close`, {}),
      send("patch", `/${first.id}`, { title: "Other" }),
      send("post", `/${first.id}/versions`, {}),
    ]);
    expect(refused.map(({ status }) => status)).toEqual([409, 409, 409]);
    const back = await ok(send("post", `/${first.id}/reopen`, {}));
    expect(back).toMatchObject({ status: "approved", isShownToFamily: true });
    expect((await send("post", `/${first.id}/reopen`, {})).status).toBe(409);
  });

  it("lists those the family is deciding on first, and those put away last", async () => {
    const project = await invitations.designs.wedding("In order");
    await invitations.designs.approver("order-k", project);
    const away = await invitations.begin(project, "Away");
    await ok(invitations.at(cd, "post", project, `/${away.id}/close`, {}));
    await invitations.shown(project, "Waiting");
    await invitations.begin(project, "Ours");
    const items = await invitations.listed(project);
    expect(items.map(({ title }) => title)).toEqual(["Waiting", "Ours", "Away"]);
    expect(items[0]?.current).toMatchObject({ status: "shared", cover: null });
    expect(items[1]?.current).toBeNull();
  });
});
