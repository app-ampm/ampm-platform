import type { Household } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { auditsOf, faultsOf, messageOf } from "./functions-suite.js";
import { GUESTS, startGuests, type GuestsSuite } from "./guests-suite.js";
import type { Login } from "./weddings-suite.js";

/**
 * Who is asked to which function (TW-50, TW-51, AC-23.3, phase 3 slice 1b, D-357): many at once, all or none, and one
 * event in the history for each guest it changed something for.
 */
describe("Asking guests to functions (e2e)", () => {
  let guests: GuestsSuite;
  let host: Login;
  let projectId: string;
  let haldi: string;
  let sangeet: string;
  const rsvp = () => guests.rsvp.subject;
  const added = async (wedding: string, name: string) => (await guests.add(wedding, { name })).id;

  beforeAll(async () => {
    guests = await startGuests("E2E-Invites");
    host = await guests.suite.staff("host", "hospitality");
    projectId = await guests.guestWedding("Asked", host);
    haldi = await added(projectId, "Haldi");
    sangeet = await added(projectId, "Sangeet");
  });
  afterAll(() => guests.suite.close());

  const idsOf = ({ guests: people }: Household) => people.map(({ id }) => id);
  const askedTo = async (home: Household): Promise<string[][]> => {
    const res = await guests.on(rsvp(), "get", projectId, `/households/${home.id}`);
    const { guests: people } = res.body.data as Household;
    return people.map(({ invitedTo = [] }) => invitedTo.map(({ functionId }) => functionId).sort());
  };
  const both = () => [haldi, sangeet].sort();

  it("AC-23.3: asks 800 guests at once in well under 30 seconds, with one event for each", async () => {
    const { prisma } = guests.suite;
    const big = await guests.guestWedding("Eight hundred");
    const pheras = await added(big, "Pheras");
    const { id: familyGroupId } = await guests.household(big);
    await prisma.guest.createMany({
      data: Array.from({ length: 799 }, (_, at) => ({
        projectId: big,
        familyGroupId,
        firstName: `Guest ${at}`,
        source: "ampm_entry" as const,
      })),
    });
    const started = Date.now();
    const res = await guests.invite(big, { matching: { side: "bride" }, invite: [pheras] });
    expect(res.body.data).toEqual({ changed: 800 });
    expect(Date.now() - started).toBeLessThan(30_000);
    const where = { projectId: big, functionId: pheras, isInvited: true };
    const unanswered = { ...where, status: "no_response" as const };
    expect(await prisma.guestFunctionAttendance.count({ where: unanswered })).toBe(800);
    const events = await prisma.auditEvent.count({
      where: { projectId: big, entityType: "guest", action: "update" },
    });
    expect(events).toBe(800);
    // Again changes nothing, and says nothing.
    const again = await guests.invite(big, { matching: {}, invite: [pheras] });
    expect(again.body.data).toEqual({ changed: 0 });
    expect(await prisma.auditEvent.count({ where: { projectId: big, action: "update" } })).toBe(
      800,
    );
  });

  it("changes only those picked, or those the filters leave", async () => {
    const bride = await guests.household(projectId, {
      guests: [{ firstName: "Asha", dietaryPreference: "jain" }, { firstName: "Bina" }],
    });
    const groom = await guests.household(projectId, { name: "Rao", side: "groom" });
    const [asha = ""] = idsOf(bride);
    expect(
      (await guests.invite(projectId, { guestIds: [asha], invite: both() })).body.data,
    ).toEqual({ changed: 1 });
    expect(await askedTo(bride)).toEqual([both(), []]);
    await guests.invite(projectId, { matching: { side: "groom" }, invite: [haldi] });
    expect(await askedTo(groom)).toEqual([[haldi]]);
    // Whoever is on one function's list, and now asked to another in its place.
    const swap = { matching: { functionId: haldi }, invite: [sangeet], takeOff: [haldi] };
    expect((await guests.invite(projectId, swap)).body.data).toEqual({ changed: 2 });
    expect(await askedTo(bride)).toEqual([[sangeet], []]);
    expect(await askedTo(groom)).toEqual([[sangeet]]);
  });

  it("keeps what somebody answered while they are off a function, for if they are asked back", async () => {
    const home = await guests.household(projectId, { name: "Iyer" });
    const [kavya = ""] = idsOf(home);
    await guests.answer(projectId, kavya, sangeet, "attending");
    const pick = { guestIds: [kavya] };
    await guests.invite(projectId, { ...pick, takeOff: [sangeet] });
    expect(await askedTo(home)).toEqual([[]]);
    const coming = `${GUESTS}?projectId=${projectId}&functionId=${sangeet}&attendance=attending`;
    expect((await guests.suite.call(rsvp(), "get", coming)).body.data.items).toEqual([]);
    await guests.invite(projectId, { ...pick, invite: [sangeet] });
    const back = (await guests.suite.call(rsvp(), "get", coming)).body.data.items;
    expect(back.map(({ id }: { id: string }) => id)).toEqual([kavya]);
  });

  it("writes in the history which functions, and nothing of the guest", async () => {
    const home = await guests.household(projectId, { name: "Bose" });
    const [id = ""] = idsOf(home);
    await guests.invite(projectId, { guestIds: [id], invite: [haldi] });
    const [event] = await auditsOf(guests.suite, id);
    expect(event?.afterJson).toEqual({ askedTo: [haldi], takenOff: [], together: 1 });
  });

  it("asks new people from the start, in the order they were given", async () => {
    const home = await guests.household(projectId, {
      name: "Sethi",
      guests: [
        { firstName: "Ishita", functionIds: [haldi, sangeet] },
        { firstName: "Om", ageBand: "child" },
        { firstName: "Veer", functionIds: [sangeet] },
      ],
    });
    expect(home.guests.map(({ invitedTo }) => invitedTo?.length)).toEqual([2, 0, 1]);
    expect(home.guests[2]?.invitedTo?.[0]).toMatchObject({
      name: "Sangeet",
      kind: expect.any(String),
    });
    const more = { firstName: "Tara", functionIds: [haldi] };
    const res = await guests.on(rsvp(), "post", projectId, `/households/${home.id}/guests`, more);
    expect((res.body.data as Household).guests.at(-1)?.invitedTo).toMatchObject([
      { name: "Haldi" },
    ]);
  });

  it("offers the wedding's functions, the cancelled ones left out", async () => {
    const res = await guests.on(rsvp(), "get", projectId, "/households/options");
    const names = res.body.data.functions.map(({ name }: { name: string }) => name).sort();
    expect(names).toEqual(["Haldi", "Sangeet"]);
  });

  describe("refuses, and changes nobody", () => {
    it("a function of another wedding, a cancelled one, and a guest who is not on the list", async () => {
      const home = await guests.household(projectId, { name: "Joshi" });
      const guestIds = idsOf(home);
      const elsewhere = await guests.guestWedding("Elsewhere");
      const theirs = await added(elsewhere, "Theirs");
      const { id: stranger } = (await guests.household(elsewhere)).guests[0] ?? { id: "" };
      const wrong = await guests.invite(projectId, { guestIds, invite: [haldi, theirs] });
      expect(faultsOf(wrong)).toEqual({ invite: "Choose one of the wedding’s functions" });
      const gone = await guests.invite(projectId, {
        guestIds: [...guestIds, stranger],
        invite: [haldi],
      });
      expect(gone.status).toBe(404);
      expect(messageOf(gone)).toMatch(/no longer on the list/);
      const newcomer = {
        name: "New",
        side: "both",
        guests: [{ firstName: "N", functionIds: [theirs] }],
      };
      expect((await guests.on(rsvp(), "post", projectId, "/households", newcomer)).status).toBe(
        400,
      );
      expect(await askedTo(home)).toEqual([[]]);
    });

    it("a request that names nobody, everybody twice, no function, or one both ways", async () => {
      const [id = ""] = idsOf(await guests.household(projectId, { name: "Pal" }));
      const bodies = [
        { invite: [haldi] },
        { guestIds: [id], matching: {}, invite: [haldi] },
        { guestIds: [id] },
        { guestIds: [id], invite: [haldi], takeOff: [haldi] },
      ];
      for (const body of bodies) expect((await guests.invite(projectId, body)).status).toBe(400);
    });

    it("whoever only reads who comes, and whoever is not on the wedding", async () => {
      const [id = ""] = idsOf(await guests.household(projectId, { name: "Nair" }));
      const body = { guestIds: [id], invite: [haldi] };
      expect((await guests.invite(projectId, body, host.subject)).status).toBe(403);
      const outsider = await guests.suite.staff("outsider", "rsvp_team");
      expect((await guests.invite(projectId, body, outsider.subject)).status).toBe(404);
    });
  });

  it("finds a guest by part of their mobile number, however it is spaced", async () => {
    const wedding = await guests.guestWedding("Numbers");
    await guests.household(wedding, {
      guests: [{ firstName: "Rohan", phone: "98200 11223" }, { firstName: "Meera" }],
    });
    const found = async (search: string) => {
      const query = new URLSearchParams({ projectId: wedding, search });
      const res = await guests.suite.call(rsvp(), "get", `${GUESTS}?${query}`);
      return res.body.data.items.map(({ firstName }: { firstName: string }) => firstName);
    };
    expect(await found("98200 11223")).toEqual(["Rohan"]);
    expect(await found("+91-98200")).toEqual(["Rohan"]);
    expect(await found("23")).toEqual([]);
  });

  it("is not there while the guest list is switched off", async () => {
    await guests.guestList(false);
    const res = await guests.invite(projectId, { matching: {}, invite: [haldi] });
    await guests.guestList(true);
    expect(res.status).toBe(404);
  });
});
