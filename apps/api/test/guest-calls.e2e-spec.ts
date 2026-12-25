import { indiaDay, type GuestCallInput, type HomesToCallPage } from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { auditsOf, faultsOf } from "./functions-suite.js";
import { startMessages, todayAt, type MessagesSuite } from "./guest-messages-suite.js";
import type { Login } from "./weddings-suite.js";

const DAY = 24 * 60 * 60 * 1000;
const inDays = (days: number): Date => new Date(todayAt("12:00").getTime() + days * DAY);
const dayIn = (days: number): string => indiaDay(inDays(days));

/** Whom to call, and what came of it (TW-53, phase 3 slice 3c, D-375). */
describe("Calling the homes that stay quiet (e2e)", () => {
  let guests: MessagesSuite;
  let manager: Login;
  let host: Login;
  let other: Login;

  beforeAll(async () => {
    guests = await startMessages("E2E-Calls");
    manager = await guests.suite.staff("manager", "project_manager");
    host = await guests.suite.staff("host", "hospitality");
    other = await guests.suite.staff("other", "rsvp_team");
  });
  beforeEach(() => guests.setTime("12:00"));
  afterAll(() => guests.suite.close());

  const list = async (projectId: string, query = "", subject = guests.rsvp.subject) => {
    const res = await guests.on(subject, "get", projectId, `/guest-calls${query}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data as HomesToCallPage;
  };
  const why = async (projectId: string, query = "") =>
    (await list(projectId, query)).items.map(({ household, reason }) => [household.name, reason]);
  const call = (
    projectId: string,
    householdId: string,
    body?: GuestCallInput,
    subject = guests.rsvp.subject,
  ) =>
    guests.on(subject, body ? "post" : "get", projectId, `/households/${householdId}/calls`, body);

  /** The last day to answer, so many days from today. */
  const answerBy = (projectId: string, days: number) =>
    guests.suite.prisma.weddingGuestSettings.update({
      where: { projectId },
      data: { replyBy: new Date(`${dayIn(days)}T00:00:00.000Z`) },
    });

  /** The wedding with three homes, all asked to the Haldi. */
  async function asked(name: string) {
    const wedding = await guests.threeHomes(name, manager, host, other);
    const { projectId, sharma, rao, sen } = wedding;
    const haldi = (await guests.add(projectId, { name: "Haldi" })).id;
    const guestIds = [sharma, rao, sen].map((home) => home.guests[0]?.id ?? "");
    await guests.invite(projectId, { guestIds, invite: [haldi] });
    const [meera = ""] = guestIds;
    return { ...wedding, haldi, meera };
  }

  it("lists whom a message did not reach at once, and the quiet ones after their reminders", async () => {
    const { projectId, sharma } = await asked("On the list");
    expect(await why(projectId)).toEqual([]);
    const invitationId = await guests.invitation(projectId);
    await guests.send(projectId, { invitationId, channel: "email" });
    expect(await why(projectId)).toEqual([["Sen family", "not_arrived"]]);
    guests.setTime(inDays(15));
    expect(await why(projectId)).toEqual([["Sen family", "not_arrived"]]);
    guests.setTime(inDays(16));
    const page = await list(projectId);
    expect(page.items.map(({ household }) => household.name)).toEqual([
      "Sen family",
      "Sharma family",
    ]);
    expect(page.counts).toEqual({ now: 2, mine: 0, later: 0 });
    expect(page.items[1]).toMatchObject({
      household: { id: sharma.id, side: "bride", language: "en" },
      people: 1,
      to: "Meera Sharma",
      phone: null,
      reason: "quiet",
      from: dayIn(16),
      askedAt: expect.any(String),
      openedAt: null,
      tries: 0,
      lastCall: null,
    });
    const first = await list(projectId, "?limit=1");
    expect(first.nextCursor).not.toBeNull();
    const rest = await list(projectId, `?limit=1&cursor=${first.nextCursor}`);
    expect(rest.items.map(({ household }) => household.name)).toEqual(["Sharma family"]);
    expect(rest.nextCursor).toBeNull();
    const bad = await guests.on(guests.rsvp.subject, "get", projectId, "/guest-calls?cursor=no");
    expect(Object.keys(faultsOf(bad))).toEqual(["cursor"]);
  });

  it("writes down who comes with the call, as the one reply it is, and the home is off the list", async () => {
    const { projectId, sharma, haldi, meera } = await asked("Answered");
    guests.setTime(inDays(20));
    await answerBy(projectId, 5);
    expect(await why(projectId)).toEqual([
      ["Rao family", "last_day"],
      ["Sen family", "last_day"],
      ["Sharma family", "last_day"],
    ]);
    const answers = [{ guestId: meera, functionId: haldi, status: "attending" as const }];
    const told = await call(projectId, sharma.id, {
      outcome: "answered",
      answers,
      note: " Lands on Friday ",
    });
    expect(told.status, JSON.stringify(told.body)).toBe(201);
    expect(told.body.data).toMatchObject({
      outcome: "answered",
      note: "Lands on Friday",
      callAgainOn: null,
      calledBy: { id: guests.rsvp.userId },
    });
    expect((await list(projectId)).counts.now).toBe(2);
    const replies = await guests.on(
      guests.rsvp.subject,
      "get",
      projectId,
      `/households/${sharma.id}/replies`,
    );
    expect(replies.body.data.items).toEqual([
      expect.objectContaining({ channel: "phone", people: 1, coming: 1 }),
    ]);
    // The history has what came of it, and never what they said.
    const [event] = await auditsOf(guests.suite, told.body.data.id as string);
    expect(event).toMatchObject({
      action: "create",
      afterJson: { outcome: "answered", hasNote: true },
    });
    expect(JSON.stringify(event)).not.toContain("Friday");
    const figures = await guests.on(guests.rsvp.subject, "get", projectId, "/guest-calls/figures");
    expect(figures.body.data).toEqual({
      linksSent: 0,
      linksOpened: 0,
      notReached: 0,
      repliedOnline: 0,
      repliedToUs: 1,
    });
  });

  it("keeps every try, and comes back on the day they named", async () => {
    const { projectId, rao, sen, sharma } = await asked("Tried again");
    await answerBy(projectId, -1);
    expect((await call(projectId, rao.id, { outcome: "no_answer" })).status).toBe(201);
    const back = { outcome: "call_back", callAgainOn: dayIn(3), note: "After work" } as const;
    await call(projectId, sharma.id, back);
    await call(projectId, sen.id, { outcome: "wrong_number" }, other.subject);
    expect(await why(projectId)).toEqual([["Sen family", "wrong_number"]]);
    expect(await why(projectId, "?show=later")).toEqual([
      ["Sharma family", "asked_back"],
      ["Rao family", "no_answer"],
    ]);
    guests.setTime(inDays(3));
    await call(projectId, rao.id, { outcome: "no_answer" });
    guests.setTime(inDays(4));
    expect(await why(projectId)).toEqual([
      ["Sharma family", "asked_back"],
      ["Rao family", "no_answer"],
      ["Sen family", "wrong_number"],
    ]);
    // Mine are those I called last; the wrong number was somebody else's call.
    expect(await why(projectId, "?show=mine")).toHaveLength(2);
    const [, raos] = (await list(projectId)).items;
    expect(raos).toMatchObject({ tries: 2, phone: "+919876500201" });
    const calls = (await call(projectId, rao.id)).body.data.items as { outcome: string }[];
    expect(calls.map(({ outcome }) => outcome)).toEqual(["no_answer", "no_answer"]);
  });

  it("puts whoever replied online and was asked to more since on the list", async () => {
    const { projectId, sharma, haldi, meera } = await asked("Asked to more");
    const { prisma } = guests.suite;
    await prisma.guestFunctionAttendance.updateMany({
      where: { guestId: meera, functionId: haldi },
      data: { status: "attending", respondedAt: new Date(), responseSource: "self_service" },
    });
    const link = await guests.link(projectId, { scope: "household", householdId: sharma.id });
    await prisma.rsvpResponse.create({
      data: {
        projectId,
        familyGroupId: sharma.id,
        channel: "web",
        submittedAt: new Date(),
        payload: { answers: [] },
        rsvpTokenId: link.id,
        sendId: link.id,
        noticeVersion: "test",
      },
    });
    expect(await why(projectId)).toEqual([]);
    const sangeet = (await guests.add(projectId, { name: "Sangeet" })).id;
    await guests.invite(projectId, { guestIds: [meera], invite: [sangeet] });
    expect(await why(projectId)).toEqual([["Sharma family", "new_function"]]);
  });

  it("refuses what makes no sense, and writes nothing", async () => {
    const { projectId, sharma, haldi, meera } = await asked("Refused");
    const answers = [{ guestId: meera, functionId: haldi, status: "attending" as const }];
    const faults = async (body: GuestCallInput) =>
      Object.keys(faultsOf(await call(projectId, sharma.id, body)));
    expect(await faults({ outcome: "no_answer", answers })).toEqual(["answers"]);
    expect(await faults({ outcome: "call_back" })).toEqual(["callAgainOn"]);
    expect(await faults({ outcome: "call_back", callAgainOn: dayIn(-1) })).toEqual(["callAgainOn"]);
    expect(await faults({ outcome: "wrong_number", callAgainOn: dayIn(1) })).toEqual([
      "callAgainOn",
    ]);
    const stranger = [{ guestId: meera, functionId: projectId, status: "attending" as const }];
    expect(await faults({ outcome: "answered", answers: stranger })).toEqual(["answers.0"]);
    expect(await guests.suite.prisma.guestCall.count({ where: { projectId } })).toBe(0);
  });

  it("is the RSVP team's and the Project Manager's, and not there for Hospitality or another wedding's", async () => {
    const { projectId, sharma } = await asked("Whose list");
    const get = (subject: string, path = "") =>
      guests.on(subject, "get", projectId, `/guest-calls${path}`);
    expect((await get(manager.subject)).status).toBe(200);
    expect((await get(manager.subject, "/figures")).status).toBe(200);
    expect((await get(host.subject)).status).toBe(404);
    expect((await call(projectId, sharma.id, undefined, host.subject)).status).toBe(404);
    const refused = await call(projectId, sharma.id, { outcome: "no_answer" }, host.subject);
    expect(refused.status).toBe(403);
    const elsewhere = await guests.rsvpWedding("Somewhere else");
    expect((await call(elsewhere, sharma.id, { outcome: "no_answer" })).status).toBe(404);
  });
});
