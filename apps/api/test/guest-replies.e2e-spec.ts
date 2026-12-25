import type {
  GuestAnswer,
  GuestHeadcount,
  HeadcountNeeds,
  Household,
  HouseholdReplies,
  HouseholdReplyRequest,
} from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf } from "./functions-suite.js";
import { startGuests, type GuestsSuite } from "./guests-suite.js";
import type { Login } from "./weddings-suite.js";

type Status = GuestAnswer["status"];

/**
 * What a household told the team, and how many come to each function (TW-51, TW-52, AC-10.2, AC-11.5, AC-11.6, phase 3
 * slice 1c, D-359).
 */
describe("Replies written down by the team, and the headcount (e2e)", () => {
  let guests: GuestsSuite;
  let host: Login;
  let manager: Login;
  let creative: Login;
  let projectId: string;
  let haldi: string;
  let sangeet: string;
  const rsvp = () => guests.rsvp.subject;

  beforeAll(async () => {
    guests = await startGuests("E2E-Replies");
    host = await guests.suite.staff("host", "hospitality");
    manager = await guests.suite.staff("manager", "project_manager");
    creative = await guests.suite.staff("creative", "creative");
    projectId = await guests.guestWedding("Replies", host, manager, creative);
    haldi = (await guests.add(projectId, { name: "Haldi" })).id;
    sangeet = (await guests.add(projectId, { name: "Sangeet" })).id;
  });
  afterAll(() => guests.suite.close());

  const family = (extra: Parameters<GuestsSuite["household"]>[1] = {}, wedding = projectId) =>
    guests.household(wedding, {
      guests: [
        { firstName: "Asha", dietaryPreference: "veg", functionIds: [haldi, sangeet] },
        { firstName: "Bina", dietaryPreference: "jain", functionIds: [sangeet] },
        { firstName: "Chirag", ageBand: "child", age: 8, functionIds: [sangeet] },
      ],
      ...extra,
    });
  const answer = (home: Household, at: number, functionId: string, status: Status) => ({
    guestId: home.guests[at]?.id ?? "",
    functionId,
    status,
  });
  const tell = (
    home: Household,
    answers: HouseholdReplyRequest["answers"],
    { subject = rsvp(), channel = "phone", wedding = projectId } = {},
  ) => guests.on(subject, "post", wedding, `/households/${home.id}/replies`, { channel, answers });
  const headcount = async (subject = rsvp()): Promise<GuestHeadcount> =>
    (await guests.on(subject, "get", projectId, "/guests/headcount")).body.data as GuestHeadcount;
  const numbersOf = async (functionId: string) =>
    (await headcount()).functions.find(({ id }) => id === functionId);
  const stored = (home: Household) =>
    guests.suite.prisma.guestFunctionAttendance.findMany({
      where: { guest: { familyGroupId: home.id } },
      orderBy: { id: "asc" },
    });

  it("AC-10.2: writes a call down in the rows there are, keeps it as it was told, and says who wrote it", async () => {
    const home = await family();
    const before = await stored(home);
    const all = [
      answer(home, 0, haldi, "attending"),
      answer(home, 0, sangeet, "attending"),
      answer(home, 1, sangeet, "attending"),
    ];
    expect((await tell(home, all)).status).toBe(201);
    const [, bina] = home.guests;
    const changed = await tell(home, [answer(home, 1, sangeet, "not_attending")]);
    const after = (changed.body.data as Household).guests;
    expect(after.map(({ invitedTo = [] }) => invitedTo.map(({ status }) => status))).toEqual([
      ["attending", "attending"],
      ["not_attending"],
      ["no_response"],
    ]);

    const rows = await stored(home);
    expect(rows.map(({ id }) => id)).toEqual(before.map(({ id }) => id));
    const row = rows.find(({ guestId }) => guestId === bina?.id);
    expect(row).toMatchObject({ status: "not_attending", responseSource: "ampm_call" });
    expect(row?.respondedAt).toBeInstanceOf(Date);

    const kept = await guests.suite.prisma.rsvpResponse.findMany({
      where: { familyGroupId: home.id },
      orderBy: { submittedAt: "asc" },
    });
    expect(kept.map(({ payload }) => payload)).toEqual([
      { answers: all },
      { answers: [answer(home, 1, sangeet, "not_attending")] },
    ]);
    expect(kept.every(({ capturedByUserId }) => capturedByUserId === guests.rsvp.userId)).toBe(
      true,
    );

    const res = await guests.on(rsvp(), "get", projectId, `/households/${home.id}/replies`);
    expect((res.body.data as HouseholdReplies).items).toEqual([
      expect.objectContaining({ channel: "phone", people: 1, coming: 0 }),
      expect.objectContaining({ channel: "phone", people: 2, coming: 2 }),
    ]);

    // The history says whose answers changed, and never what they were.
    const event = (await auditsOf(guests.suite, home.id)).at(-1);
    expect(event?.afterJson).toEqual({
      replyId: kept[1]?.id,
      channel: "phone",
      guestIds: [bina?.id],
    });
  });

  it("AC-11.5 and AC-11.6: counts a change at once, and the same reply again changes no number", async () => {
    const start = await numbersOf(sangeet);
    const home = await family({ name: "Rao family", side: "groom" });
    const said = [
      answer(home, 0, sangeet, "attending"),
      answer(home, 1, sangeet, "attending"),
      answer(home, 2, sangeet, "attending"),
      answer(home, 0, haldi, "tentative"),
    ];
    await tell(home, said, { channel: "whatsapp" });
    const now = await headcount();
    const after = now.functions.find(({ id }) => id === sangeet);
    expect(after).toMatchObject({
      name: "Sangeet",
      invited: (start?.invited ?? 0) + 3,
      coming: (start?.coming ?? 0) + 3,
      children: (start?.children ?? 0) + 1,
    });
    const eats = (diet: string | null) =>
      (after?.diets.find((each) => each.diet === diet)?.guests ?? 0) -
      (start?.diets.find((each) => each.diet === diet)?.guests ?? 0);
    expect([eats("veg"), eats("jain"), eats(null)]).toEqual([1, 1, 1]);
    expect(now.functions.find(({ id }) => id === haldi)?.maybe).toBe(1);

    await tell(home, said, { channel: "whatsapp" });
    expect(await headcount()).toEqual(now);

    await tell(home, [answer(home, 2, sangeet, "not_attending")]);
    expect(await numbersOf(sangeet)).toMatchObject({
      coming: (after?.coming ?? 0) - 1,
      children: (after?.children ?? 0) - 1,
      notComing: (after?.notComing ?? 0) + 1,
    });
  });

  it("counts people and households once, and a cancelled function nowhere", async () => {
    const wedding = await guests.guestWedding("Totals");
    const pheras = (await guests.add(wedding, { name: "Pheras" })).id;
    const brunch = (await guests.add(wedding, { name: "Brunch" })).id;
    const totals = async () => {
      const res = await guests.on(rsvp(), "get", wedding, "/guests/headcount");
      const { people, households, functions } = res.body.data as GuestHeadcount;
      return { people, households, names: functions.map(({ name }) => name) };
    };
    const home = await family(
      {
        guests: [
          { firstName: "Asha", functionIds: [pheras, brunch] },
          { firstName: "Bina", functionIds: [brunch] },
          { firstName: "Not asked" },
        ],
      },
      wedding,
    );
    await family({ guests: [{ firstName: "Dev", functionIds: [pheras] }] }, wedding);
    const said = [answer(home, 0, pheras, "attending"), answer(home, 0, brunch, "attending")];
    await tell(home, [...said, answer(home, 1, brunch, "not_attending")], { wedding });
    expect(await totals()).toEqual({
      people: { invited: 3, coming: 1, waiting: 1 },
      households: { invited: 2, waiting: 1 },
      names: expect.arrayContaining(["Pheras", "Brunch"]),
    });

    await guests.suite.prisma.weddingFunction.update({
      where: { id: brunch },
      data: { status: "cancelled", cancelledAt: new Date() },
    });
    // Bina was asked only to the brunch, and is counted nowhere.
    expect(await totals()).toEqual({
      people: { invited: 2, coming: 1, waiting: 1 },
      households: { invited: 2, waiting: 1 },
      names: ["Pheras"],
    });
  });

  it("takes an answer back, and refuses one nobody has a place for, for all of them", async () => {
    const home = await family({ name: "Iyer family" });
    const other = await family({ name: "Joshi family" });
    await tell(home, [answer(home, 0, haldi, "attending")]);
    await tell(home, [answer(home, 0, haldi, "no_response")]);
    const [row] = (await stored(home)).filter(({ functionId }) => functionId === haldi);
    expect(row).toMatchObject({ status: "no_response", respondedAt: null, responseSource: null });

    const refused = await tell(home, [
      answer(home, 0, sangeet, "attending"),
      answer(home, 1, haldi, "attending"),
      answer(other, 0, sangeet, "attending"),
    ]);
    expect(Object.keys(faultsOf(refused))).toEqual(["answers.1", "answers.2"]);
    expect((await stored(home)).every(({ status }) => status === "no_response")).toBe(true);
    const gone = await guests.on(rsvp(), "get", projectId, `/households/${projectId}/replies`);
    expect(gone.status).toBe(404);
  });

  it("AC-10.7: says what those who come need, to those who may read it, and leaves out who doesn't come", async () => {
    const home = await family({ name: "Kapoor family" });
    const [asha, bina] = home.guests;
    for (const guest of [asha, bina]) {
      const was = { allergiesText: null, accessibilityNeeds: null };
      const body = { ...was, allergiesText: "Peanuts", was };
      await guests.on(rsvp(), "put", projectId, `/guests/${guest?.id}/needs`, body);
    }
    await tell(home, [answer(home, 0, sangeet, "attending")]);
    const read = (subject: string) =>
      guests.on(subject, "get", projectId, "/guests/headcount/needs");
    const { guests: people } = (await read(host.subject)).body.data as HeadcountNeeds;
    expect(people.filter(({ household }) => household.id === home.id)).toEqual([
      {
        guestId: asha?.id,
        salutation: null,
        firstName: "Asha",
        lastName: null,
        household: { id: home.id, name: "Kapoor family" },
        allergiesText: "Peanuts",
        accessibilityNeeds: null,
        comingTo: [sangeet],
      },
    ]);
    // What somebody may not read is not there for them; what they may not write is refused.
    expect((await read(creative.subject)).status).toBe(404);
  });

  it("lets each role read and write what the matrix gives it (permission-matrix §5.10)", async () => {
    const home = await family({ name: "Mehta family" });
    const one = [answer(home, 0, haldi, "attending")];
    const log = (subject: string) =>
      guests.on(subject, "get", projectId, `/households/${home.id}/replies`);
    const count = (subject: string) => guests.on(subject, "get", projectId, "/guests/headcount");
    const outsider = await guests.suite.staff("outsider", "rsvp_team");
    const statuses = async (subject: string) => [
      (await count(subject)).status,
      (await tell(home, one, { subject })).status,
      (await log(subject)).status,
    ];
    expect(await statuses(manager.subject)).toEqual([200, 201, 200]);
    // Hospitality reads who comes; it writes no answer and reads no reply as it was told.
    expect(await statuses(host.subject)).toEqual([200, 403, 404]);
    expect(await statuses(creative.subject)).toEqual([404, 404, 404]);
    expect(await statuses(outsider.subject)).toEqual([404, 404, 404]);
  });

  it("is not there while the guest list is off", async () => {
    await guests.guestList(false);
    try {
      expect((await guests.on(rsvp(), "get", projectId, "/guests/headcount")).status).toBe(404);
    } finally {
      await guests.guestList(true);
    }
  });
});
