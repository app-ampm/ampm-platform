import type { Household } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { startRsvp, type RsvpSuite } from "./rsvp-suite.js";

const ASHA = "+91 98765 00001";
const KABIR = "+91 98765 00002";
const MEHRA = "+91 98765 00003";
const ASHA_SEN = { name: "Asha Sen", phone: ASHA };

/** Who opens a link that many hold: whoever has the code (GR-02, AC-10.11, AC-10.12, AC-17.7; D-364). */
describe("A side's link (e2e)", () => {
  let rsvp: RsvpSuite;
  let projectId: string;
  let sen: Household;
  let bride: Awaited<ReturnType<RsvpSuite["link"]>>;
  let everyone: Awaited<ReturnType<RsvpSuite["link"]>>;

  beforeAll(async () => {
    rsvp = await startRsvp("E2E-Rsvp-Side");
    projectId = await rsvp.rsvpWedding("Links");
    sen = await rsvp.household(projectId, {
      name: "Sen family",
      guests: [
        { firstName: "Asha", lastName: "Sen", phone: ASHA },
        { firstName: "Kabir", lastName: "Sen", phone: KABIR },
      ],
    });
    await rsvp.household(projectId, {
      name: "Mehra family",
      side: "groom",
      guests: [{ firstName: "Rohan", lastName: "Mehra", phone: MEHRA }],
    });
    bride = await rsvp.link(projectId, { scope: "side", side: "bride" });
    everyone = await rsvp.link(projectId, { scope: "wedding" });
  });
  beforeEach(() => rsvp.forgetTries());
  afterAll(() => rsvp.suite.close());

  it.each([
    ["a full name", "Asha Sen", ASHA],
    ["capitals, stops and spaces", "  ASHA   sen. ", "098765 00001"],
    ["the household's name", "Sen Family", KABIR],
    ["one of them with another's number", "Kabir Sen", ASHA],
  ])("opens a household by %s, with the code sent to it", async (_how, name, phone) => {
    expect(await rsvp.enterBy(bride.secret, { name, phone })).toMatchObject({
      result: "found",
      household: { name: "Sen family", guests: 2 },
    });
  });

  it("AC-17.7: opens nothing on a name and a number alone, and sends the code to the number on the list", async () => {
    const sessions = () =>
      rsvp.suite.prisma.guestSession.count({ where: { rsvpTokenId: bride.id } });
    const before = await sessions();
    const { screenCode, ticket, ...answer } = await rsvp.find(bride.secret, ASHA_SEN);
    expect(answer).toEqual({
      ...{ expiresInSeconds: 300, resendAfterSeconds: 30 },
      by: ["sms", "email"],
    });
    expect(await sessions()).toBe(before);
    const [sent] = await rsvp.suite.prisma.notification.findMany({
      where: { entityType: "family_group", entityId: sen.id },
      orderBy: { id: "desc" },
      take: 1,
    });
    expect(sent).toMatchObject({ channel: "sms", templateKey: "auth.client_otp" });
    // Nothing in the ticket says whose it is, nor the code.
    expect(ticket).not.toMatch(new RegExp(`${sen.id}|${screenCode}`));
    expect(Buffer.from(ticket.slice(3), "base64url").toString("latin1")).not.toContain("Asha");
  });

  it("sends the code to the email of whoever has the number as well", async () => {
    const phone = "+91 98765 00031";
    const { id: entityId } = await rsvp.household(projectId, {
      name: "Bose family",
      guests: [{ firstName: "Mira", lastName: "Bose", phone, email: "mira.bose@example.com" }],
    });
    await rsvp.find(bride.secret, { name: "Mira Bose", phone });
    const sent = await rsvp.suite.prisma.notification.findMany({ where: { entityId } });
    expect(sent.map(({ channel }) => channel).sort()).toEqual(["email", "sms"]);
  });

  const typed = (code: string, ticket: string, token = bride.secret) =>
    rsvp.guest("post", "code", { token, ticket, code });
  const refusedOf = async (sent: ReturnType<typeof typed>) => {
    const { status, body } = await sent;
    return [status, body.error?.details?.[0]?.path];
  };
  const REFUSED = [400, "code"];
  const wrongFor = (code: string) => (code === "000000" ? "111111" : "000000");

  it("takes a code once, for its own link, and not after five wrong ones", async () => {
    const first = await rsvp.find(bride.secret, ASHA_SEN);
    const code = first.screenCode ?? "";
    expect(await refusedOf(typed(code, first.ticket, everyone.secret))).toEqual(REFUSED);
    expect((await typed(code, first.ticket)).status).toBe(200);
    expect(await refusedOf(typed(code, first.ticket))).toEqual(REFUSED);

    const second = await rsvp.find(bride.secret, ASHA_SEN);
    const right = second.screenCode ?? "";
    for (let tries = 0; tries < 5; tries += 1) {
      expect(await refusedOf(typed(wrongFor(right), second.ticket))).toEqual(REFUSED);
    }
    expect(await refusedOf(typed(right, second.ticket))).toEqual(REFUSED);
    expect(await refusedOf(typed(right, `${second.ticket}x`))).toEqual(REFUSED);
  });

  it.each([
    ["a number that is nobody's", "Asha Sen", "+91 90000 00001"],
    ["a name that is nearly right", "Aasha Sen", ASHA],
    ["a first name alone", "Asha", ASHA],
    ["a household of the other side", "Rohan Mehra", MEHRA],
  ])("answers %s as it answers a guest, and tells the team", async (_how, name, phone) => {
    const { screenCode, ticket, ...answer } = await rsvp.find(bride.secret, { name, phone });
    const known = await rsvp.find(bride.secret, ASHA_SEN);
    const { screenCode: _code, ticket: ofKnown, ...sameAnswer } = known;
    expect(screenCode).toBeUndefined();
    expect(answer).toEqual(sameAnswer);
    // A ticket is as long as the name and the number in it, whether or not a household is.
    const length = Buffer.byteLength(`${name}${phone.replaceAll(" ", "")}`);
    const ofAsha = Buffer.byteLength(`Asha Sen${ASHA.replaceAll(" ", "")}`);
    const bytes = (sealed: string) => Buffer.from(sealed.slice(3), "base64url").length;
    expect(bytes(ticket) - length).toBe(bytes(ofKnown) - ofAsha);
    expect(await refusedOf(typed("123456", ticket))).toEqual(REFUSED);
    const claimedPhone = phone.replaceAll(" ", "");
    const where = { projectId, claimedName: name, claimedPhone, status: "open" } as const;
    expect(await rsvp.suite.prisma.guestSupportRequest.count({ where })).toBe(1);
  });

  it("AC-10.12: tells the team of a guest who had no code, and of nobody who did", async () => {
    const { ticket } = await rsvp.find(bride.secret, ASHA_SEN);
    const claims = () =>
      rsvp.suite.prisma.guestSupportRequest.count({
        where: { projectId, claimedName: "Asha Sen", claimedPhone: "+919876500001" },
      });
    expect(await claims()).toBe(0);
    const none = await rsvp.guest("post", "no-code", { token: bride.secret, ticket });
    expect([none.status, none.body.data]).toEqual([200, { result: "held" }]);
    expect(await claims()).toBe(1);
  });

  it("finds the other side by the whole wedding's link", async () => {
    const answer = await rsvp.enterBy(everyone.secret, { name: "Rohan Mehra", phone: MEHRA });
    expect(answer).toMatchObject({ household: { name: "Mehra family", guests: 1 } });
  });

  it("sends no code to somebody whose name and number are two households'", async () => {
    const twice = { firstName: "Tara", lastName: "Rao", phone: "+91 98765 00009" };
    await rsvp.household(projectId, { name: "Rao", guests: [twice] });
    await rsvp.household(projectId, { name: "Rao of Pune", guests: [twice] });
    const answer = await rsvp.find(bride.secret, { name: "Tara Rao", phone: twice.phone });
    expect(answer.screenCode).toBeUndefined();
  });

  it("shows nothing of the household until they say that it is theirs", async () => {
    const { sessionToken: session } = await rsvp.enterBy(bride.secret, ASHA_SEN);
    const { status, body } = await rsvp.guest("get", "household", undefined, session);
    expect([status, body.error?.details?.[0]?.message]).toEqual([401, "not_confirmed"]);
    expect((await rsvp.guest("post", "confirm", {}, session)).status).toBe(200);
    expect((await rsvp.guest("get", "household", undefined, session)).status).toBe(200);
  });

  it("needs a person, and stops one who tries number after number", async () => {
    const who = { token: bride.secret, ...ASHA_SEN };
    const bot = await rsvp.guest("post", "find", { ...who, botToken: "" });
    expect([bot.status, bot.body.error.details[0].path]).toEqual([400, "botToken"]);
    const tries = [];
    for (let at = 0; at < 11; at += 1) {
      const res = await rsvp.guest("post", "find", { ...who, name: "No One", botToken: "x" });
      tries.push(res.status);
    }
    expect(tries).toEqual([...Array<number>(10).fill(200), 429]);
  });
});
