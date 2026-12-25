import type { Household, RsvpFindAnswer, RsvpHousehold } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { auditsOf } from "./functions-suite.js";
import { startRsvp, type RsvpSuite } from "./rsvp-suite.js";

const ASHA = "+91 98765 00001";
const KABIR = "+91 98765 00002";
const MEHRA = "+91 98765 00003";

/** The guests' own way to their household (GR-01, GR-02; AC-10.6, AC-10.11, AC-17.7, phase 3 slice 2a, D-364). */
describe("A guest's link (e2e)", () => {
  let rsvp: RsvpSuite;
  let projectId: string;
  let sen: Household;
  let mehra: Household;
  let sangeet: string;
  let bride: Awaited<ReturnType<RsvpSuite["link"]>>;

  beforeAll(async () => {
    rsvp = await startRsvp("E2E-Rsvp");
    projectId = await rsvp.rsvpWedding("Links");
    sangeet = (await rsvp.add(projectId, { name: "Sangeet" })).id;
    sen = await rsvp.household(projectId, {
      name: "Sen family",
      maxAdditionalGuests: 1,
      guests: [
        { firstName: "Asha", lastName: "Sen", phone: ASHA, functionIds: [sangeet] },
        { firstName: "Kabir", lastName: "Sen", phone: KABIR },
      ],
    });
    mehra = await rsvp.household(projectId, {
      name: "Mehra family",
      side: "groom",
      guests: [{ firstName: "Rohan", lastName: "Mehra", phone: MEHRA }],
    });
    bride = await rsvp.link(projectId, { scope: "side", side: "bride" });
  });
  beforeEach(() => rsvp.forgetTries());
  afterAll(() => rsvp.suite.close());

  const sessionOf = (answer: RsvpFindAnswer): string => {
    expect(answer.result).toBe("found");
    return answer.result === "found" ? answer.sessionToken : "";
  };
  const enter = async (token: string): Promise<string> => {
    const { sessionToken } = await rsvp.start(token);
    expect((await rsvp.guest("post", "confirm", {}, sessionToken)).status).toBe(200);
    return sessionToken;
  };
  const refusal = async (session: string, path = "household") => {
    const { status, body } = await rsvp.guest("get", path, undefined, session);
    return [status, body.error?.details?.[0]?.message];
  };

  describe("what a link opens to", () => {
    it("says whose wedding it is, and never whose household", async () => {
      const link = await rsvp.link(projectId, { scope: "household", householdId: sen.id });
      const answer = await rsvp.open(link.secret);
      expect(answer).toMatchObject({
        state: "open",
        scope: "household",
        side: null,
        wedding: { hotel: "The Lake Pavilion", replyBy: null },
        contact: { phone: "+919820011122", hours: "10:00 to 19:00" },
      });
      expect(JSON.stringify(answer)).not.toMatch(/Sen|Asha/);
      const { status, headers } = await rsvp.guest("post", "open", { token: link.secret });
      expect([status, headers["cache-control"]]).toEqual([200, "no-store"]);
    });

    it("AC-16.4: says what a household reads on its own link, and nothing of a language on a side's", async () => {
      const { id: householdId } = await rsvp.household(projectId, {
        name: "Verma family",
        side: "bride",
        language: "hi",
        guests: [{ firstName: "Sunita", lastName: "Verma" }],
      });
      const own = await rsvp.link(projectId, { scope: "household", householdId });
      expect((await rsvp.open(own.secret)).language).toBe("hi");
      expect((await rsvp.open(bride.secret)).language).toBeNull();
    });

    it("counts each opening for the team", async () => {
      const link = await rsvp.link(projectId, { scope: "side", side: "groom" });
      await rsvp.open(link.secret);
      await rsvp.open(link.secret);
      const list = await rsvp.on(rsvp.rsvp.subject, "get", projectId, "/guest-links");
      const shown = list.body.data.items.find(({ id }: { id: string }) => id === link.id);
      expect(shown).toMatchObject({ timesOpened: 2, url: link.url, state: "open" });
    });

    it("says nothing at all for a link nobody made", async () => {
      const nothing = { scope: null, side: null, language: null, wedding: null, contact: null };
      const unknown = { state: "unknown", ...nothing };
      expect(await rsvp.open(`rvl_${"A".repeat(43)}`)).toEqual(unknown);
      expect(await rsvp.open("something else")).toEqual(unknown);
    });

    it("is a route that does not exist while the guest list is off, whatever is sent", async () => {
      await rsvp.guestList(false);
      const shut = await Promise.all([
        rsvp.guest("post", "open", { token: bride.secret }),
        rsvp.guest("post", "find", { nonsense: true }),
        rsvp.guest("get", "household"),
      ]);
      await rsvp.guestList(true);
      expect(shut.map(({ status }) => status)).toEqual([404, 404, 404]);
    });
  });

  describe("AC-10.11: a side's link", () => {
    it.each([
      ["a full name", "Asha Sen", ASHA],
      ["capitals, stops and spaces", "  ASHA   sen. ", "098765 00001"],
      ["the household's name", "Sen Family", KABIR],
      ["one of them with another's number", "Kabir Sen", ASHA],
    ])("finds a household by %s", async (_how, name, phone) => {
      const answer = await rsvp.find(bride.secret, { name, phone });
      expect(answer).toMatchObject({
        result: "found",
        household: { name: "Sen family", guests: 2 },
      });
    });

    it.each([
      ["a number that is nobody's", "Asha Sen", "+91 90000 00001"],
      ["a name that is nearly right", "Aasha Sen", ASHA],
      ["a first name alone", "Asha", ASHA],
      ["a household of the other side", "Rohan Mehra", MEHRA],
    ])("holds %s, with the same answer every time", async (_how, name, phone) => {
      expect(await rsvp.find(bride.secret, { name, phone })).toEqual({ result: "held" });
    });

    it("finds the other side by the whole wedding's link", async () => {
      const everyone = await rsvp.link(projectId, { scope: "wedding" });
      const answer = await rsvp.find(everyone.secret, { name: "Rohan Mehra", phone: MEHRA });
      expect(answer).toMatchObject({ household: { name: "Mehra family", guests: 1 } });
    });

    it("holds somebody whose name and number are two households'", async () => {
      const twice = { firstName: "Tara", lastName: "Rao", phone: "+91 98765 00009" };
      await rsvp.household(projectId, { name: "Rao", guests: [twice] });
      await rsvp.household(projectId, { name: "Rao of Pune", guests: [twice] });
      const answer = await rsvp.find(bride.secret, { name: "Tara Rao", phone: twice.phone });
      expect(answer).toEqual({ result: "held" });
    });

    it("shows nothing of the household until they say that it is theirs", async () => {
      const session = sessionOf(await rsvp.find(bride.secret, { name: "Asha Sen", phone: ASHA }));
      expect(await refusal(session)).toEqual([401, "not_confirmed"]);
      expect((await rsvp.guest("post", "confirm", {}, session)).status).toBe(200);
      expect((await rsvp.guest("get", "household", undefined, session)).status).toBe(200);
    });

    it("needs a person, and stops one who tries number after number", async () => {
      const who = { token: bride.secret, name: "Asha Sen", phone: ASHA };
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

  describe("AC-10.6: a session is of one household", () => {
    it("reads its own people and the functions they are asked to, and nothing private", async () => {
      await rsvp.suite.prisma.guest.update({
        where: { id: sen.guests[0]?.id ?? "" },
        data: { allergiesText: "Peanuts", internalNotes: "Seat apart" },
      });
      const link = await rsvp.link(projectId, { scope: "household", householdId: mehra.id });
      const other = await enter(link.secret);
      const session = await enter(
        (
          await rsvp.on(rsvp.rsvp.subject, "get", projectId, `/guest-links?householdId=${sen.id}`)
        ).body.data.items[0].url.split("#k=")[1],
      );
      const { body } = await rsvp.guest("get", "household", undefined, session);
      const own = body.data as RsvpHousehold;
      expect(own).toMatchObject({
        name: "Sen family",
        mayAdd: 1,
        sentAt: null,
        functions: [{ id: sangeet, name: "Sangeet", kind: "sangeet" }],
        guests: [
          { firstName: "Asha", answers: [{ functionId: sangeet, isComing: null }] },
          { firstName: "Kabir", answers: [] },
        ],
      });
      expect(JSON.stringify(own)).not.toMatch(/Peanuts|Seat apart|98765|Mehra/);
      const theirs = await rsvp.guest("get", "household", undefined, other);
      expect(theirs.body.data).toMatchObject({ name: "Mehra family", functions: [] });
      expect(JSON.stringify(theirs.body)).not.toContain("Sen");
    });

    it("has no route that takes another household's id, and no session opens the team's", async () => {
      const session = sessionOf(await rsvp.find(bride.secret, { name: "Asha Sen", phone: ASHA }));
      await rsvp.guest("post", "confirm", {}, session);
      expect((await rsvp.guest("get", `household/${mehra.id}`, undefined, session)).status).toBe(
        404,
      );
      const sneaky = await rsvp.guest(
        "get",
        `household?householdId=${mehra.id}`,
        undefined,
        session,
      );
      expect(sneaky.body.data.name).toBe("Sen family");
      const team = await rsvp.guest("get", "/guests-admin/guests", undefined, session);
      expect(team.status).toBe(401);
    });
  });

  describe("AC-17.7: a session ends with its link", () => {
    it("is refused from the moment the team stops the link", async () => {
      const own = await rsvp.household(projectId, { name: "Iyer family" });
      const link = await rsvp.link(projectId, { scope: "household", householdId: own.id });
      const session = await enter(link.secret);
      await rsvp.on(rsvp.rsvp.subject, "post", projectId, `/guest-links/${link.id}/stop`);
      expect(await refusal(session)).toEqual([401, "link_closed"]);
    });

    it("is refused once its household is off the list, whose own link stops with it", async () => {
      const own = await rsvp.household(projectId, {
        name: "Nair family",
        guests: [{ firstName: "Meera", lastName: "Nair", phone: "+91 98765 00021" }],
      });
      const link = await rsvp.link(projectId, { scope: "household", householdId: own.id });
      const who = { name: "Meera Nair", phone: "+91 98765 00021" };
      const shared = sessionOf(await rsvp.find(bride.secret, who));
      const session = await enter(link.secret);
      await rsvp.on(rsvp.rsvp.subject, "delete", projectId, `/households/${own.id}`);
      expect(await refusal(session)).toEqual([401, "link_closed"]);
      expect(await refusal(shared)).toEqual([401, "household_gone"]);
      expect((await rsvp.open(link.secret)).state).toBe("stopped");
    });

    it("ends after two hours without a press, and when they leave", async () => {
      const session = sessionOf(await rsvp.find(bride.secret, { name: "Asha Sen", phone: ASHA }));
      await rsvp.guest("post", "confirm", {}, session);
      const row = await rsvp.suite.prisma.guestSession.findFirstOrThrow({
        orderBy: { id: "desc" },
      });
      const longAgo = new Date(Date.now() - 121 * 60_000);
      await rsvp.suite.prisma.guestSession.update({
        where: { id: row.id },
        data: { lastSeenAt: longAgo },
      });
      expect(await refusal(session)).toEqual([401, "session_expired"]);
      await rsvp.suite.prisma.guestSession.update({
        where: { id: row.id },
        data: { lastSeenAt: new Date() },
      });
      expect((await rsvp.guest("post", "leave", {}, session)).status).toBe(200);
      expect(await refusal(session)).toEqual([401, "session_ended"]);
    });

    it("keeps only the hash of a token, and names the guest in the history by link and session", async () => {
      const session = sessionOf(await rsvp.find(bride.secret, { name: "Asha Sen", phone: ASHA }));
      await rsvp.guest("post", "confirm", {}, session);
      const row = await rsvp.suite.prisma.guestSession.findFirstOrThrow({
        orderBy: { id: "desc" },
      });
      expect(JSON.stringify(row)).not.toContain(session);
      const [event, ...more] = await rsvp.suite.prisma.auditEvent.findMany({
        where: { entityId: row.id },
      });
      expect(more).toEqual([]);
      expect(event).toMatchObject({
        action: "create",
        actorType: "guest_token",
        actorUserId: null,
        actorRef: `rsvp:${bride.id}/session:${row.id}`,
        afterJson: { householdId: sen.id },
      });
    });

    it.each(["", "Bearer", "rvs_nothing", `rvs_${"A".repeat(43)}`])(
      "asks to open the link again for the token %j",
      async (token) => {
        expect(await refusal(token)).toEqual([401, "no_session"]);
      },
    );
  });

  it("leaves no secret of a link in the history", async () => {
    const [made] = await auditsOf(rsvp.suite, bride.id);
    expect(made?.afterJson).toEqual({ linkScope: "side", side: "bride", lastDay: null });
    const row = await rsvp.suite.prisma.rsvpToken.findUniqueOrThrow({ where: { id: bride.id } });
    expect(JSON.stringify(row)).not.toContain(bride.secret);
  });
});
