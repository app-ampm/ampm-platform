import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { startMessages, todayAt, type MessagesSuite } from "./guest-messages-suite.js";
import { secretOf } from "./rsvp-suite.js";
import { YEAR, type Login } from "./weddings-suite.js";

/** An invitation on its way to the guests (TW-41, TW-54, phase 3 slice 3a, D-372). */
describe("Sending an invitation to the guests (e2e)", () => {
  let guests: MessagesSuite;
  let host: Login;
  let manager: Login;
  let creative: Login;
  let other: Login;

  beforeAll(async () => {
    guests = await startMessages("E2E-Messages");
    host = await guests.suite.staff("host", "hospitality");
    manager = await guests.suite.staff("manager", "project_manager");
    creative = await guests.suite.staff("creative", "creative");
    other = await guests.suite.staff("other", "rsvp_team");
  });
  beforeEach(() => {
    guests.setTime("12:00");
    guests.emails.length = 0;
  });
  afterAll(() => guests.suite.close());

  const wedding = (name: string) => guests.threeHomes(name, host, manager, creative);
  const ALL = { channel: "whatsapp" } as const;

  describe("what a batch would do", () => {
    it("says how each household is reached and what is still open, and writes to nobody", async () => {
      const { projectId, sharma } = await wedding("Asked first");
      const functionId = (await guests.add(projectId)).id;
      const [meera] = sharma.guests;
      await guests.invite(projectId, { guestIds: [meera?.id ?? ""], invite: [functionId] });
      const invitationId = await guests.invitation(projectId);
      expect(await guests.check(projectId, { invitationId, ...ALL })).toEqual({
        homes: 3,
        byEmail: 1,
        byWhatsapp: 0,
        byHand: 1,
        unreachable: 1,
        haveItAlready: 0,
        askedToNothing: 2,
        needSide: 0,
        sendAt: todayAt("12:00").toISOString(),
      });
      const side = { invitationId, channel: "email", side: "groom" } as const;
      expect(await guests.check(projectId, side)).toMatchObject({ homes: 1, byHand: 1 });
      expect(guests.emails).toEqual([]);
      expect((await guests.messages(projectId)).size).toBe(0);
    });

    it("counts only those with something left to answer when asked to", async () => {
      const { projectId, sharma, rao } = await wedding("Left to answer");
      const functionId = (await guests.add(projectId)).id;
      const invitationId = await guests.invitation(projectId, { type: "reminder" });
      const ask = { invitationId, ...ALL, unansweredOnly: true };
      expect((await guests.check(projectId, ask)).homes).toBe(0);
      await guests.answer(projectId, sharma.guests[0]?.id ?? "", functionId, "no_response");
      await guests.answer(projectId, rao.guests[0]?.id ?? "", functionId, "attending");
      expect(await guests.check(projectId, ask)).toMatchObject({ homes: 1, byEmail: 1 });
    });
  });

  describe("AC-28.3: how it reaches each household", () => {
    it("emails the family's words with the household's own link, and leaves the others to the team", async () => {
      const { projectId, sharma, rao, sen } = await wedding("Ananya & Kabir");
      const invitationId = await guests.invitation(projectId, { words: "Join us.\nWith love" });
      const batch = await guests.send(projectId, { invitationId, ...ALL });
      expect(batch).toMatchObject({
        invitation: { id: invitationId, title: "The invitation", type: "invitation" },
        versionNumber: 1,
        state: "by_hand",
        askedBy: { id: guests.rsvp.userId },
        counts: { homes: 3, byHand: 1, sent: 1, failed: 1, waiting: 0, sending: 0, opened: 0 },
      });

      expect(guests.emails).toHaveLength(1);
      const [email] = guests.emails;
      expect(email).toMatchObject({
        recipientType: "guest",
        recipientId: sharma.guests[0]?.id,
        address: "meera@example.com",
        templateKey: "guest_message.invitation",
        content: { subject: "E2E-Messages Ananya & Kabir: your invitation" },
      });
      const url = email?.variables["link"] ?? "";
      expect((await guests.open(secretOf({ url }))).state).toBe("open");
      const text = email?.content.kind === "email" ? email.content.text : "";
      expect(text).toContain(`Namaste ${sharma.name},\n\nJoin us.\nWith love\n\n`);
      expect(text).toContain("+919820011122 (10:00 to 19:00)");

      const messages = await guests.messages(projectId);
      expect(messages.get(sharma.name)).toMatchObject({
        to: "Meera Sharma",
        channel: "email",
        status: "sent",
        isByHand: false,
        openedAt: expect.any(String),
      });
      expect(messages.get(rao.name)).toMatchObject({ status: "by_hand", isByHand: true });
      expect(messages.get(sen.name)).toMatchObject({
        status: "failed",
        reason: "no_address",
        to: null,
      });
      expect((await guests.batch(projectId, batch.id)).counts.opened).toBe(1);
    });

    it("writes to the main contact, or to another adult when they cannot be reached", async () => {
      const projectId = await guests.rsvpWedding("Whom to write to");
      await guests.household(projectId, {
        guests: [
          { firstName: "Nobody" },
          { firstName: "Tara", ageBand: "child", email: "tara@example.com" },
          { firstName: "Dev", email: "dev@example.com" },
        ],
      });
      const invitationId = await guests.invitation(projectId);
      await guests.send(projectId, { invitationId, channel: "email" });
      expect(guests.emails.map(({ address }) => address)).toEqual(["dev@example.com"]);
    });

    it("keeps to the ways the family agreed to", async () => {
      const { projectId } = await wedding("By email alone");
      const invitationId = await guests.invitation(projectId, { channels: ["email", "print"] });
      expect((await guests.batches(projectId, "post", "", { invitationId, ...ALL })).status).toBe(
        400,
      );
      const email = { invitationId, channel: "email" } as const;
      expect(await guests.check(projectId, email)).toMatchObject({ byEmail: 1, unreachable: 2 });
    });

    it("speaks each household's language, and gives each side its own words", async () => {
      const projectId = await guests.rsvpWedding("Two families");
      const home = (name: string, side: "bride" | "groom" | "both", language: "en" | "hi" = "en") =>
        guests.household(projectId, {
          name,
          side,
          language,
          guests: [{ firstName: name, email: `${name.toLowerCase()}@example.com` }],
        });
      await home("Bela", "bride", "hi");
      await home("Gopal", "groom");
      await home("Uma", "both");
      const words = { bride: "From the bride", groom: "From the groom" };
      const invitationId = await guests.invitation(projectId, { words });
      const body = { invitationId, channel: "email" } as const;
      expect((await guests.check(projectId, body)).needSide).toBe(1);
      expect((await guests.batches(projectId, "post", "", body)).status).toBe(400);
      await guests.send(projectId, { ...body, othersRead: "groom" });
      const said = guests.emails.map(({ address, templateKey, variables }) => [
        address,
        templateKey,
        variables["words"],
      ]);
      expect(said.sort()).toEqual([
        ["bela@example.com", "guest_message.invitation.hi", "From the bride"],
        ["gopal@example.com", "guest_message.invitation", "From the groom"],
        ["uma@example.com", "guest_message.invitation", "From the groom"],
      ]);
    });

    it("sends a save the date without a link, before there is a number to ring", async () => {
      const projectId = await guests.guestWedding("Save the date");
      const home = { guests: [{ firstName: "Meera", email: "meera@example.com" }] };
      const { id } = await guests.household(projectId, home);
      const invitationId = await guests.invitation(projectId, { type: "save_the_date" });
      const batch = await guests.send(projectId, { invitationId, channel: "email" });
      expect(batch.counts).toMatchObject({ sent: 1, opened: null });
      expect(guests.emails[0]?.variables).not.toHaveProperty("link");
      expect(await guests.suite.prisma.rsvpToken.count({ where: { familyGroupId: id } })).toBe(0);
    });
  });

  describe("what is not sent", () => {
    it("sends nothing the family has not agreed to, and nobody gets one twice unless told", async () => {
      const { projectId } = await wedding("Agreed first");
      const draft = await guests.invitation(projectId, { isAgreed: false });
      expect(
        (await guests.batches(projectId, "post", "", { invitationId: draft, ...ALL })).status,
      ).toBe(409);
      const invitationId = await guests.invitation(projectId);
      const body = { invitationId, ...ALL };
      await guests.send(projectId, body);
      // The household nobody could reach may be tried again; the two others have theirs.
      expect(await guests.check(projectId, body)).toMatchObject({ homes: 1, haveItAlready: 2 });
      await guests.send(projectId, { ...body, side: "bride", again: true });
      expect(guests.emails).toHaveLength(2);
      const res = await guests.batches(projectId, "post", "", { ...body, side: "bride" });
      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain("has this already");
    });

    it("goes to one household three times in a day at most, told to or not", async () => {
      const { projectId } = await wedding("Again and again");
      const invitationId = await guests.invitation(projectId);
      const body = { invitationId, ...ALL, side: "bride" as const };
      await guests.send(projectId, body);
      for (let time = 2; time <= 3; time += 1) {
        await guests.send(projectId, { ...body, again: true });
      }
      const sent = guests.emails.length;
      const res = await guests.batches(projectId, "post", "", { ...body, again: true });
      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain("3 times in a day");
      expect(guests.emails).toHaveLength(sent);

      // The day after, they may get it again.
      const createdAt = new Date(Date.now() - 25 * 60 * 60_000);
      await guests.suite.prisma.invitationRecipient.updateMany({
        where: { projectId },
        data: { createdAt },
      });
      await guests.send(projectId, { ...body, again: true });
    });

    it("needs the RSVP team's number for a link, and somebody to write to", async () => {
      const projectId = await guests.guestWedding("Nobody to ring");
      const invitationId = await guests.invitation(projectId);
      const res = await guests.batches(projectId, "post", "", { invitationId, ...ALL });
      expect(res.status).toBe(409);
      expect(res.body.error.message).toContain("phone guests can ring");
      const empty = await guests.rsvpWedding("Nobody at all");
      const theirs = await guests.invitation(empty);
      const none = await guests.batches(empty, "post", "", { invitationId: theirs, ...ALL });
      expect(none.status).toBe(409);
    });

    it("refuses a time that is past, at night or after the wedding", async () => {
      const { projectId } = await wedding("The right time");
      const invitationId = await guests.invitation(projectId);
      const at = async (sendAt: string) =>
        (await guests.batches(projectId, "post", "/check", { invitationId, ...ALL, sendAt }))
          .status;
      expect(await at(todayAt("11:00").toISOString())).toBe(400);
      expect(await at(todayAt("21:00").toISOString())).toBe(400);
      expect(await at(todayAt("20:59").toISOString())).toBe(200);
      expect(await at(`${YEAR}-11-22T06:00:00.000Z`)).toBe(200);
      expect(await at(`${YEAR}-11-23T06:00:00.000Z`)).toBe(400);
    });
  });

  it("lets the RSVP team send, a project manager read, and nobody else see it", async () => {
    const { projectId, rao } = await wedding("Who may send");
    const invitationId = await guests.invitation(projectId);
    const body = { invitationId, ...ALL };
    const batch = await guests.send(projectId, body);
    const message = (await guests.messages(projectId)).get(rao.name)?.id ?? "";
    const tries = async (subject: string) => [
      (await guests.batches(projectId, "get", "", undefined, subject)).status,
      (await guests.on(subject, "get", projectId, "/guest-messages")).status,
      (await guests.batches(projectId, "post", "", body, subject)).status,
      (await guests.batches(projectId, "post", `/${batch.id}/cancel`, {}, subject)).status,
      (await guests.byHand(projectId, message, undefined, subject)).status,
    ];
    expect(await tries(manager.subject)).toEqual([200, 200, 403, 403, 403]);
    for (const { subject } of [host, creative, other]) {
      expect(await tries(subject)).toEqual([404, 404, 404, 404, 404]);
    }
    await guests.guestList(false);
    expect(await tries(guests.rsvp.subject)).toEqual([404, 404, 404, 404, 404]);
    await guests.guestList(true);
  });

  it("sends the message to whoever asks first, with a link that opens nothing", async () => {
    const { projectId } = await wedding("Seen first");
    const invitationId = await guests.invitation(projectId);
    guests.setTime("23:00");
    const res = await guests.batches(projectId, "post", "/try", { invitationId, language: "hi" });
    expect(res.status).toBe(204);
    expect(guests.emails).toHaveLength(1);
    expect(guests.emails[0]).toMatchObject({
      recipientType: "user",
      recipientId: guests.rsvp.userId,
      templateKey: "guest_message.invitation.hi",
    });
    expect(guests.emails[0]?.variables["link"]).toMatch(/\/rsvp$/);
    expect((await guests.messages(projectId)).size).toBe(0);
  });

  it("keeps in its history how many were written to, never whom or with which link", async () => {
    const { projectId, rao } = await wedding("The history");
    const invitationId = await guests.invitation(projectId);
    const { id } = await guests.send(projectId, { invitationId, ...ALL });
    const message = (await guests.messages(projectId)).get(rao.name)?.id ?? "";
    await guests.byHand(projectId, message, { outcome: "sent" });
    const { prisma } = guests.suite;
    const events = await prisma.auditEvent.findMany({ where: { projectId } });
    const of = (entityId: string) => events.filter((event) => event.entityId === entityId);
    expect(of(id)).toMatchObject([
      { action: "create", afterJson: { homes: 3, channel: "whatsapp" } },
    ]);
    expect(of(message)).toMatchObject([{ action: "update", afterJson: { status: "sent" } }]);
    const links = events.filter(({ entityType }) => entityType === "rsvp_token");
    expect(links.map(({ actorType }) => actorType)).toEqual(["system", "system"]);
    expect(JSON.stringify(events)).not.toMatch(/rvl_|meera@|98765/);
  });
});
