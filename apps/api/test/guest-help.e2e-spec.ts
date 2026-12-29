import type { GuestHelpItem, Household } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { auditsOf } from "./functions-suite.js";
import { DEV_BOT_CHECK, startRsvp, type RsvpSuite } from "./rsvp-suite.js";
import type { Login } from "./weddings-suite.js";

/** Somebody the list does not know (TW-57, AC-10.12, phase 3 slice 2a, D-364): kept for the team, and never counted. */
describe("AC-10.12: guests who need the team (e2e)", () => {
  let rsvp: RsvpSuite;
  let host: Login;
  let manager: Login;
  let projectId: string;
  let sen: Household;
  const team = () => rsvp.rsvp.subject;

  beforeAll(async () => {
    rsvp = await startRsvp("E2E-Help");
    host = await rsvp.suite.staff("host", "hospitality");
    manager = await rsvp.suite.staff("manager", "project_manager");
    projectId = await rsvp.rsvpWedding("Asked", host, manager);
    sen = await rsvp.household(projectId, {
      name: "Sen family",
      guests: [{ firstName: "Asha", lastName: "Sen", phone: "+91 98765 00101" }],
    });
  });
  beforeEach(() => rsvp.forgetTries());
  afterAll(() => rsvp.suite.close());

  const help = async (query = ""): Promise<GuestHelpItem[]> => {
    const res = await rsvp.on(team(), "get", projectId, `/guest-help${query}`);
    expect(res.status).toBe(200);
    return res.body.data.items as GuestHelpItem[];
  };
  const settle = (id: string, how: "match" | "close", body: object, subject = team()) =>
    rsvp.on(subject, "post", projectId, `/guest-help/${id}/${how}`, body);

  let groom: Awaited<ReturnType<RsvpSuite["link"]>>;
  beforeAll(async () => {
    groom = await rsvp.link(projectId, { scope: "side", side: "groom" });
  });

  it("waits for the team, is on no list and in no count, and is told of once an hour", async () => {
    const before = await rsvp.suite.prisma.guest.count({ where: { projectId } });
    const who = { name: "Aasha Sen", phone: "+91 98765 00101" };
    await rsvp.find(groom.secret, who);
    await rsvp.find(groom.secret, { ...who, name: "aasha  SEN" });
    await rsvp.find(groom.secret, { name: "Somebody Else", phone: "+91 98765 00199" });
    const asked = await help("?kind=match");
    expect(asked).toMatchObject([
      {
        name: "Aasha Sen",
        ...{ timesAsked: 2, status: "open" },
        // Her family is on the other side than the link she had, which the team sees.
        maybe: [{ id: sen.id, side: "bride", people: sen.guests.length, hasNumber: true }],
      },
      { name: "Somebody Else", timesAsked: 1, maybe: [] },
    ]);
    expect(await rsvp.suite.prisma.guest.count({ where: { projectId } })).toBe(before);
    const told = {
      recipientId: rsvp.rsvp.userId,
      templateKey: "guest.asked",
      entityId: projectId,
    };
    const heard = await rsvp.suite.prisma.notification.count({
      where: { ...told, channel: "in_app" },
    });
    expect(heard).toBe(1);
    const quiet = {
      recipientId: manager.userId,
      templateKey: "guest.asked",
      entityId: projectId,
    };
    expect(await rsvp.suite.prisma.notification.count({ where: quiet })).toBe(0);
  });

  it("is found by the same name and number once the team says who they are", async () => {
    const who = { name: "Aasha Sen", phone: "+91 98765 00101" };
    const [asked] = await help("?kind=match");
    const res = await settle(asked?.id ?? "", "match", { householdId: sen.id });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      status: "resolved",
      household: { name: "Sen family" },
    });
    // The code goes to the number the team rang, which is not on the list.
    const answer = await rsvp.enterBy(groom.secret, who);
    expect(answer).toMatchObject({ household: { name: "Sen family" } });
    const wrong = await rsvp.find(groom.secret, { ...who, name: "Aasha Senn" });
    expect(wrong.screenCode).toBeUndefined();
    expect((await settle(asked?.id ?? "", "match", { householdId: sen.id })).status).toBe(409);
  });

  it("is not found any more once the team takes a wrong match back, on an open page too", async () => {
    const who = { name: "Aasha Sen", phone: "+91 98765 00101" };
    const { sessionToken: session } = await rsvp.enterBy(groom.secret, who);
    const [matched] = await help("?view=settled");
    const res = await settle(matched?.id ?? "", "close", { note: "Not our Asha" });
    expect(res.body.data).toMatchObject({ status: "closed", household: null });
    expect((await rsvp.guest("post", "confirm", {}, session)).status).toBe(401);
    expect((await rsvp.find(groom.secret, who)).screenCode).toBeUndefined();
  });

  it("is closed with the reason when they are nobody's guest", async () => {
    const asked = (await help("?kind=match")).find(({ name }) => name === "Somebody Else");
    expect((await settle(asked?.id ?? "", "close", { note: "" })).status).toBe(400);
    const res = await settle(asked?.id ?? "", "close", { note: "Not invited" }, host.subject);
    expect(res.body.data).toMatchObject({
      status: "closed",
      note: "Not invited",
      household: null,
    });
    const settled = await help("?view=settled");
    expect(settled.map(({ status }) => status)).toEqual(["closed", "closed"]);
    const [event] = (await auditsOf(rsvp.suite, asked?.id ?? "")).slice(-1);
    expect(event?.afterJson).toEqual({ status: "closed" });
  });

  it("cannot be a household of another wedding, nor be settled from one", async () => {
    await rsvp.find(groom.secret, { name: "Lost Guest", phone: "+91 98765 00177" });
    const asked = (await help()).find(({ name }) => name === "Lost Guest");
    const elsewhere = await rsvp.rsvpWedding("Next door");
    const theirs = await rsvp.household(elsewhere, { name: "Theirs" });
    const res = await settle(asked?.id ?? "", "match", { householdId: theirs.id });
    expect([res.status, res.body.error.details[0].path]).toEqual([400, "householdId"]);
    const path = `/guest-help/${asked?.id ?? ""}/close`;
    expect((await rsvp.on(team(), "post", elsewhere, path, { note: "No" })).status).toBe(404);
  });

  it("ends the session of a household that is not theirs, and asks the team instead", async () => {
    const own = await rsvp.household(projectId, { name: "Khan family" });
    const link = await rsvp.link(projectId, { scope: "household", householdId: own.id });
    const { sessionToken } = await rsvp.start(link.secret);
    const who = { name: "Sameer Khan", phone: "+91 98765 00155" };
    expect((await rsvp.guest("post", "not-us", who, sessionToken)).status).toBe(400);
    const sent = [who, { ...who, name: "Someone Else" }].map((claim) =>
      rsvp.guest("post", "not-us", { ...claim, botToken: DEV_BOT_CHECK }, sessionToken),
    );
    const answers = await Promise.all(sent);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 401]);
    expect((await rsvp.guest("post", "confirm", {}, sessionToken)).status).toBe(401);
    const kept = (await help()).filter(({ phone }) => phone === "+919876500155");
    expect(kept).toHaveLength(1);
  });
});
