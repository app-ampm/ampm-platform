import {
  type GuestHelpItem,
  type HouseholdReplies,
  RSVP_NOTICE_VERSION,
  RSVP_NOTICES,
  type RsvpHousehold,
} from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { startReplies, type RepliesSuite } from "./rsvp-reply-suite.js";
import type { RsvpSuite } from "./rsvp-suite.js";

/** The reply a household sends once from its link (GR-06, AC-10.1 and beside it, phase 3 slice 2b, D-365). */
describe("A guest's reply (e2e)", () => {
  let on: RepliesSuite;
  let rsvp: RsvpSuite;
  let projectId: string;
  let haldi: string;
  let sangeet: string;
  const team = () => rsvp.rsvp.subject;

  beforeAll(async () => {
    on = await startReplies("E2E-Reply");
    ({ rsvp, projectId, haldi, sangeet } = on);
  });
  beforeEach(() => rsvp.forgetTries());
  afterAll(() => rsvp.suite.close());

  it("AC-10.1: answers for everybody, in the rows the team writes, and is kept as it was sent", async () => {
    const { household, link, session } = await on.opened();
    const reply = on.replyOf(household);
    const res = await on.send(session, reply);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const shown = res.body.data as RsvpHousehold;
    expect(shown.sentAt).toEqual(expect.any(String));
    expect(shown.guests).toMatchObject([
      { dietaryPreference: "jain", answers: [{ isComing: true }, { isComing: false }] },
      { dietaryPreference: "veg", answers: [{ functionId: sangeet, isComing: true }] },
    ]);
    const rows = await on.answersIn(household);
    expect(rows).toHaveLength(3);
    expect(rows.every(({ responseSource }) => responseSource === "self_service")).toBe(true);
    const [kept, ...more] = await on.repliesOf(household);
    expect(more).toEqual([]);
    expect(kept).toMatchObject({
      channel: "web",
      capturedByUserId: null,
      rsvpTokenId: link.id,
      sendId: reply.sendId,
      noticeVersion: RSVP_NOTICE_VERSION,
      payload: { added: [], needs: [household.guests[1]?.id] },
    });
    expect(JSON.stringify(kept)).not.toMatch(/Peanuts|Asha/);
    const events = await rsvp.suite.prisma.auditEvent.findMany({
      where: { entityId: household.id, actorType: "guest_token" },
    });
    expect(events).toMatchObject([
      {
        action: "update",
        actorUserId: null,
        afterJson: { replyId: kept?.id, addedIds: [], needsIds: [household.guests[1]?.id] },
      },
    ]);
    const told = await rsvp.on(team(), "get", projectId, `/households/${household.id}/replies`);
    expect((told.body.data as HouseholdReplies).items).toMatchObject([
      { channel: "web", writtenBy: null, people: 2, coming: 2 },
    ]);
  });

  it("AC-10.7: gives a need to the team alone, beside what it knew, and never back to the page", async () => {
    const { household, session } = await on.opened();
    const kabir = household.guests[1]?.id ?? "";
    await rsvp.suite.prisma.guest.update({
      where: { id: kabir },
      data: { allergiesText: "Carries an EpiPen" },
    });
    const unfed = on.replyOf(household);
    const refused = await on.send(session, {
      ...unfed,
      guests: unfed.guests.map((guest) => ({ ...guest, dietaryPreference: null })),
    });
    expect([refused.status, refused.body.error.details[0].path]).toEqual([
      400,
      "guests.0.dietaryPreference",
    ]);
    const res = await on.send(session, unfed);
    expect(JSON.stringify(res.body)).not.toMatch(/Peanuts|EpiPen/);
    const needs = await rsvp.on(team(), "get", projectId, `/households/${household.id}/needs`);
    expect(needs.body.data.guests).toEqual([
      { guestId: kabir, allergiesText: "Carries an EpiPen\nPeanuts", accessibilityNeeds: null },
    ]);
  });

  describe("AC-10.4: whom the household brings", () => {
    const tara = {
      firstName: "Tara",
      ageBand: "child" as const,
      age: 6,
      dietaryPreference: "veg" as const,
    };
    const both = () => [
      { functionId: haldi, isComing: false },
      { functionId: sangeet, isComing: true },
    ];

    it("is as many as AMPM allows, asked to what the household is asked to", async () => {
      const { household, session } = await on.opened({ maxAdditionalGuests: 1 });
      const two = [tara, { ...tara, firstName: "Mira" }].map((one) => ({
        ...one,
        answers: both(),
      }));
      const refused = await on.send(session, on.replyOf(household, { added: two }));
      expect(refused.status).toBe(403);
      expect(await on.repliesOf(household)).toEqual([]);
      const res = await on.send(session, on.replyOf(household, { added: two.slice(0, 1) }));
      expect(res.body.data).toMatchObject({ mayAdd: 0, guests: [{}, {}, { firstName: "Tara" }] });
      const added = await rsvp.suite.prisma.guest.findFirst({
        where: { familyGroupId: household.id, source: "self_added" },
        include: { attendance: true },
      });
      expect(added).toMatchObject({ firstName: "Tara", age: 6, isGroupPrimary: false });
      expect(added?.attendance.map(({ status }) => status).sort()).toEqual([
        "attending",
        "not_attending",
      ]);
    });
  });

  describe("AC-10.13: once it is sent", () => {
    it("is locked for the page, and the team changes the same answers", async () => {
      const { household, link, session } = await on.opened();
      await on.send(session, on.replyOf(household));
      const again = await on.send(session, on.replyOf(household));
      expect([again.status, again.body.error.details]).toEqual([
        409,
        [{ path: "reason", message: "replied" }],
      ]);
      const { sessionToken } = await rsvp.start(link.secret);
      await rsvp.guest("post", "confirm", {}, sessionToken);
      const reopened = await rsvp.guest("get", "household", undefined, sessionToken);
      expect(reopened.body.data.sentAt).toEqual(expect.any(String));
      expect((await on.send(sessionToken, on.replyOf(household))).status).toBe(409);

      const message = "Dadi can’t come to the haldi after all.";
      const asked = await rsvp.guest("post", "ask", { message, answerBy: "call" }, sessionToken);
      expect([asked.status, asked.body.data]).toEqual([200, { ok: true }]);
      const list = await rsvp.on(team(), "get", projectId, "/guest-help?kind=correction");
      const [help] = list.body.data.items as GuestHelpItem[];
      expect(help).toMatchObject({
        kind: "correction",
        message,
        answerBy: "call",
        name: "Asha Sen",
        household: { id: household.id },
        maybe: [],
      });

      const answers = [
        { guestId: household.guests[0]?.id, functionId: haldi, status: "not_attending" },
      ];
      const path = `/households/${household.id}/replies`;
      const fixed = await rsvp.on(team(), "post", projectId, path, { channel: "phone", answers });
      expect(fixed.status).toBe(201);
      expect(await on.answersIn(household)).toHaveLength(3);
      expect((await on.repliesOf(household)).map(({ channel }) => channel)).toEqual([
        "web",
        "phone",
      ]);
      const at = (how: string, body: object) =>
        rsvp.on(team(), "post", projectId, `/guest-help/${help?.id ?? ""}/${how}`, body);
      expect((await at("match", { householdId: household.id })).status).toBe(409);
      expect((await at("sort", {})).body.data).toMatchObject({
        status: "resolved",
        household: { id: household.id },
        note: null,
      });
      expect((await at("close", { note: "Late" })).status).toBe(409);
    });

    it("asks a question before it is sent, and the same words once", async () => {
      const { household, session } = await on.opened();
      const ask = { message: "Is there parking?", answerBy: "whatsapp" };
      await rsvp.guest("post", "ask", ask, session);
      await rsvp.guest("post", "ask", ask, session);
      const list = await rsvp.on(team(), "get", projectId, "/guest-help?kind=question");
      expect(list.body.data.items).toMatchObject([
        { household: { id: household.id }, timesAsked: 2, status: "open" },
      ]);
      const id = list.body.data.items[0].id as string;
      const closed = await rsvp.on(team(), "post", projectId, `/guest-help/${id}/close`, {
        note: "Answered on the phone",
      });
      expect(closed.body.data).toMatchObject({ status: "closed", household: { id: household.id } });
    });
  });

  it("is refused when the invitation is not what the page showed any more", async () => {
    const { household, session } = await on.opened();
    const reply = on.replyOf(household);
    const kabir = household.guests[1]?.id ?? "";
    const invites = { guestIds: [kabir], invite: [haldi] };
    const asked = await rsvp.on(team(), "post", projectId, "/guests/functions", invites);
    expect(asked.status, JSON.stringify(asked.body)).toBeLessThan(300);
    const res = await on.send(session, reply);
    expect([res.status, res.body.error.details[0].message]).toEqual([409, "changed"]);
    expect((await on.answersIn(household)).every(({ respondedAt }) => respondedAt === null)).toBe(
      true,
    );
  });

  it("never answers for somebody of another household (AC-10.6)", async () => {
    const mine = await on.opened();
    const theirs = await on.opened();
    const res = await on.send(mine.session, on.replyOf(theirs.household));
    expect([res.status, res.body.error.details[0].message]).toEqual([409, "changed"]);
    expect(await on.repliesOf(theirs.household)).toEqual([]);
  });

  it("AC-27.1: keeps that the notice was on the page in Hindi", async () => {
    const { household, session } = await on.opened({ language: "hi" });
    const { version } = RSVP_NOTICES.hi;
    const res = await on.send(session, on.replyOf(household, { noticeVersion: version }));
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(await on.repliesOf(household)).toMatchObject([{ noticeVersion: version }]);
  });

  it("AC-27.1: is refused with an older privacy notice", async () => {
    const { household, session } = await on.opened();
    const res = await on.send(
      session,
      on.replyOf(household, { noticeVersion: "guest-notice-2026-01-01" }),
    );
    expect([res.status, res.body.error.details[0].message]).toEqual([409, "notice"]);
  });

  it("AC-11.4: is taken after the last day to answer, and the team is told", async () => {
    const late = { recipientId: rsvp.rsvp.userId, templateKey: "guest.replied_late" };
    const heard = () =>
      rsvp.suite.prisma.notification.count({ where: { ...late, channel: "in_app" } });
    expect(await heard()).toBe(0);
    const yesterday = new Date(Date.now() - 30 * 60 * 60 * 1000);
    await rsvp.suite.prisma.weddingGuestSettings.update({
      where: { projectId },
      data: { replyBy: yesterday },
    });
    const { household, session } = await on.opened();
    expect((await on.send(session, on.replyOf(household))).status).toBe(200);
    expect(await heard()).toBe(1);
    // Another family's within the hour adds none, and the notice names nobody.
    const next = await on.opened();
    expect((await on.send(next.session, on.replyOf(next.household))).status).toBe(200);
    expect(await heard()).toBe(1);
    const said = await rsvp.suite.prisma.notification.findMany({ where: late });
    const names = [household, next.household].flatMap(({ name, guests }) => [
      name,
      ...guests.map(({ firstName }) => firstName),
    ]);
    for (const name of names) expect(JSON.stringify(said)).not.toContain(name);
  });

  it("says yes or no to WhatsApp for the household, where AMPM has a number of it (U-10)", async () => {
    const [asha, kabir] = [
      { firstName: "Asha", phone: "+919800000001", functionIds: [haldi, sangeet] },
      { firstName: "Kabir", functionIds: [sangeet] },
    ];
    const { household, session } = await on.opened({ guests: [asha, kabir] });
    const yes = on.replyOf(household, { takesWhatsapp: true });
    expect((await on.send(session, yes)).body.data).toMatchObject({ takesWhatsapp: true });
    const where = { id: household.id };
    const { whatsappOptInAt } = await rsvp.suite.prisma.familyGroup.findUniqueOrThrow({ where });
    expect(whatsappOptInAt).toEqual(expect.any(Date));

    const quiet = await on.opened();
    const unasked = await on.send(quiet.session, on.replyOf(quiet.household));
    expect(unasked.body.data).toMatchObject({ takesWhatsapp: null });
  });

  it("needs somebody who said that the household is theirs, on a link that opens", async () => {
    const { household, link } = await on.opened();
    const { sessionToken } = await rsvp.start(link.secret);
    expect((await on.send(sessionToken, on.replyOf(household))).status).toBe(401);
    await rsvp.guest("post", "confirm", {}, sessionToken);
    await rsvp.on(team(), "post", projectId, `/guest-links/${link.id}/stop`);
    expect((await on.send(sessionToken, on.replyOf(household))).status).toBe(401);
    expect(await on.repliesOf(household)).toEqual([]);
  });
});
