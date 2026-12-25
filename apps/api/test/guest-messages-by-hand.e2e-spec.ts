import type { GuestHandMessage } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { startMessages, todayAt, type MessagesSuite } from "./guest-messages-suite.js";
import { secretOf } from "./rsvp-suite.js";

/** What somebody of the team sends a guest from their own WhatsApp (TW-54, phase 3 slice 3a, D-372). */
describe("Messages sent by hand (e2e)", () => {
  let guests: MessagesSuite;

  beforeAll(async () => {
    guests = await startMessages("E2E-ByHand");
  });
  beforeEach(() => guests.setTime("12:00"));
  afterAll(() => guests.suite.close());

  it("gives the number and all the words, and keeps who sent it and what came of it", async () => {
    const { projectId, rao } = await guests.threeHomes("By hand");
    const invitationId = await guests.invitation(projectId);
    const { id: batchId } = await guests.send(projectId, { invitationId, channel: "whatsapp" });
    const message = (await guests.messages(projectId)).get(rao.name);
    const id = message?.id ?? "";
    const res = await guests.byHand(projectId, id);
    expect(res.status).toBe(200);
    expect(res.headers["cache-control"]).toBe("no-store");
    const { phone, text } = res.body.data as GuestHandMessage;
    expect(phone).toBe("+919876500201");
    const url = /https?:\S+/.exec(text)?.[0] ?? "";
    expect((await guests.start(secretOf({ url }))).sessionToken).toBeTruthy();

    guests.setTime("21:30");
    expect((await guests.byHand(projectId, id)).status).toBe(409);
    guests.setTime("12:30");
    const settled = async (outcome: string) => {
      const answer = await guests.byHand(projectId, id, { outcome });
      expect(answer.status, JSON.stringify(answer.body)).toBe(200);
      return answer.body.data;
    };
    expect(await settled("sent")).toMatchObject({
      status: "sent",
      isByHand: true,
      sentAt: todayAt("12:30").toISOString(),
      sentBy: { id: guests.rsvp.userId },
    });
    expect((await guests.batch(projectId, batchId)).state).toBe("done");
    expect(await settled("by_hand")).toMatchObject({
      status: "by_hand",
      sentAt: null,
      sentBy: null,
    });
    expect(await settled("wrong_number")).toMatchObject({
      status: "failed",
      reason: "wrong_number",
    });
    expect((await guests.byHand(projectId, id)).status).toBe(409);
  });

  it("hands nothing over for a stopped link, and is not for a message the mail server took", async () => {
    const { projectId, rao, sharma } = await guests.threeHomes("Stopped meanwhile");
    const invitationId = await guests.invitation(projectId);
    await guests.send(projectId, { invitationId, channel: "whatsapp" });
    const messages = await guests.messages(projectId);
    const team = guests.rsvp.subject;
    const links = await guests.on(team, "get", projectId, `/guest-links?householdId=${rao.id}`);
    const linkId = links.body.data.items[0].id as string;
    await guests.on(team, "post", projectId, `/guest-links/${linkId}/stop`);
    expect((await guests.byHand(projectId, messages.get(rao.name)?.id ?? "")).status).toBe(409);
    const emailed = messages.get(sharma.name)?.id ?? "";
    expect((await guests.byHand(projectId, emailed)).status).toBe(409);
    expect((await guests.byHand(projectId, emailed, { outcome: "sent" })).status).toBe(409);
  });
});
