import type { ClientInvitationDetail, ClientInvitationItem } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PM, SA } from "./designs-suite.js";
import { NOBODY } from "./functions-suite.js";
import {
  EACH_SIDE,
  EVERYONE,
  newestOf,
  startInvitations,
  type InvitationsSuite,
} from "./invitations-suite.js";
import type { Login } from "./weddings-suite.js";

const YES = { decision: "approved" };

/** Who works on a wedding's invitations, and what its family reads of them (permission-matrix §5.10, §6, D-338). */
describe("Who reads the invitations (e2e)", () => {
  let invitations: InvitationsSuite;
  let id: string;
  let kiara: Login;
  let asha: Login;
  let rsvp: Login;

  beforeAll(async () => {
    invitations = await startInvitations("E2E-InvitationAccess");
    const { designs } = invitations;
    id = await designs.wedding("Access");
    kiara = await designs.approver("inv-k", id);
    asha = await designs.suite.family("inv-a", id);
    rsvp = await designs.suite.staff("inv-rg", "rsvp_team", id);
  });
  afterAll(async () => invitations.designs.suite.close());

  const ok: InvitationsSuite["designs"]["ok"] = (sent) => invitations.designs.ok(sent);
  const own = (who: Login, invitationId: string): Promise<ClientInvitationDetail> =>
    ok(invitations.own(who, id, `/${invitationId}`));

  it("lets the RSVP team put the words right, and nothing more", async () => {
    const suite = await invitations.begin(id, "Put right");
    const versionId = newestOf(await invitations.version(id, suite.id, { words: EVERYONE })).id;
    const at = `/${suite.id}/versions/${versionId}`;
    const send = (method: "post" | "patch" | "delete", path: string, body?: object) =>
      invitations.at(rsvp.subject, method, id, path, body);
    expect(newestOf(await ok(send("patch", at, { words: EACH_SIDE }))).words).toEqual(EACH_SIDE);
    const refused = await Promise.all([
      send("post", "", { title: "Mine", type: "update", channels: ["sms"] }),
      send("post", `/${suite.id}/versions`, {}),
      send("post", `${at}/share`, {}),
      send("post", `/${suite.id}/close`, {}),
      send("delete", at),
    ]);
    expect(refused.map(({ status }) => status)).toEqual([403, 403, 403, 403, 403]);
    // Pictures are no part of its work (§5.14), so their address is not there for it.
    const picture = { mimeType: "image/jpeg", sizeBytes: 4 };
    expect((await send("post", `${at}/pictures`, picture)).status).toBe(404);
    // The Project Manager shows one too, and only the Super Admin deletes one (§5.10).
    expect((await invitations.at(PM, "delete", id, at)).status).toBe(403);
    await ok(invitations.at(PM, "post", id, `${at}/share`, {}));
    const spare = await invitations.begin(id, "Never shown");
    await ok(invitations.at(SA, "delete", id, `/${spare.id}`));
    expect((await invitations.at(SA, "get", id, `/${spare.id}`)).status).toBe(404);
  });

  it("answers as if there were none to anybody else", async () => {
    const suite = await invitations.begin(id, "Not theirs");
    const { designs } = invitations;
    const vendors = await designs.suite.staff("inv-vc", "vendor_coordinator", id);
    const stranger = await designs.suite.staff("inv-out", "creative");
    const others = [vendors, stranger, kiara].map(({ subject }) => subject);
    for (const subject of [...others, "local:fa", "local:ht", "local:demo"]) {
      for (const path of ["", `/${suite.id}`]) {
        const { status } = await invitations.at(subject, "get", id, path);
        expect([403, 404], subject + path).toContain(status);
      }
    }
    expect((await invitations.at(SA, "get", id, `/${NOBODY}`)).status).toBe(404);
    const elsewhere = await designs.wedding("Elsewhere");
    expect((await invitations.at(SA, "get", elsewhere, `/${suite.id}`)).status).toBe(404);
    await designs.suite.switchTo(false);
    try {
      expect((await invitations.at(SA, "get", id)).status).toBe(404);
      expect((await invitations.own(kiara, id)).status).toBe(404);
    } finally {
      await designs.suite.switchTo(true);
    }
  });

  it("shows the family what it was shown, and not that a next one is being made", async () => {
    const suite = await invitations.begin(id, "The suite");
    expect((await invitations.own(kiara, id, `/${suite.id}`)).status).toBe(404);
    await invitations.shownAgain(id, suite.id, EACH_SIDE);
    await invitations.version(id, suite.id, { summary: "Not ready", words: EVERYONE });
    const read = await own(kiara, suite.id);
    expect(read).toMatchObject({
      title: "The suite",
      type: "invitation",
      channels: ["whatsapp"],
      standing: "waiting",
      versions: [{ versionNumber: 1, status: "shared", words: EACH_SIDE, pictures: [] }],
      approval: { versionNumber: 1, canDecide: true },
    });
    expect(read.versions).toHaveLength(1);
    expect(JSON.stringify(read)).not.toMatch(/Not ready|design/);
    // Whoever may not answer for the wedding reads it all the same.
    expect((await own(asha, suite.id)).approval).toMatchObject({ canDecide: false });
    const { items } = await ok(invitations.own(asha, id));
    const card = items.find((item: ClientInvitationItem) => item.id === suite.id);
    expect(card).toMatchObject({ standing: "waiting", current: { cover: null } });
    expect(card.current.answerBy).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("has nothing for a demo prospect, another family, or of one put away", async () => {
    const suite = await invitations.shown(id, "Theirs alone");
    const { designs } = invitations;
    const other = await designs.wedding("Another");
    const lena = await designs.approver("inv-l", other);
    const demo = { ...lena, subject: "local:demo" };
    for (const who of [lena, demo]) {
      for (const path of ["", `/${suite.id}`]) {
        expect((await invitations.own(who, id, path)).status, who.subject + path).toBe(404);
      }
    }
    await ok(invitations.at(SA, "post", id, `/${suite.id}/close`, {}));
    expect((await invitations.own(kiara, id, `/${suite.id}`)).status).toBe(404);
  });

  it("tells whoever asked and runs the wedding what the family said", async () => {
    const { designs } = invitations;
    const wedding = await designs.wedding("Answers");
    const theirs = await designs.approver("inv-t", wedding);
    const { approvalId } = newestOf(await invitations.shown(wedding, "Answered"));
    const people = [designs.cd.userId, await designs.suite.userId(PM)];
    const heard = () =>
      Promise.all(people.map((userId) => designs.heard(userId, "invitation.answered", wedding)));
    expect(await heard()).toEqual([0, 0]);
    expect((await designs.answer(theirs, approvalId, YES)).status).toBe(200);
    expect(await heard()).toEqual([1, 1]);
  });
});
