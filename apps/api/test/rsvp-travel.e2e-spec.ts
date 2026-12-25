import type {
  HouseholdRooms,
  HouseholdTravel,
  RsvpHousehold,
  RsvpJourneyInput,
  RsvpTravelInput,
} from "@ampm/core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { LAKE } from "./functions-suite.js";
import { startReplies, type OpenedPage, type RepliesSuite } from "./rsvp-reply-suite.js";
import type { RsvpSuite } from "./rsvp-suite.js";
import { YEAR } from "./weddings-suite.js";

const FLIGHT: RsvpJourneyInput = {
  ...{ mode: "flight" as const, number: "6e 2131", date: `${YEAR}-11-19`, time: "13:05" },
  needsPickup: true,
};
const TOLD = { ...FLIGHT, number: "6E 2131" };
const HOME: RsvpJourneyInput = {
  ...FLIGHT,
  number: null,
  date: `${YEAR}-11-23`,
  time: null,
  needsPickup: false,
};
const ROOM = { needsRoom: "yes", wishes: "Savitri needs the ground floor" } as const;

/** How a household says it comes, goes home and sleeps, on its own page (GR-05, AC-11.1, AC-11.2, D-387). */
describe("A guest's travel and room (e2e)", () => {
  let on: RepliesSuite;
  let rsvp: RsvpSuite;
  let projectId: string;
  const team = () => rsvp.rsvp.subject;

  const asks = (asksTravel: boolean, asksRooms: boolean) =>
    rsvp.suite.prisma.weddingGuestSettings.update({
      where: { projectId },
      data: { asksTravel, asksRooms },
    });
  /** Sends the household's reply, with what it says of its travel. */
  const replied = (page: OpenedPage, travel: RsvpTravelInput | null = null) =>
    on.send(page.session, on.replyOf(page.household, { travel }));
  const tell = ({ session }: OpenedPage, travel: RsvpTravelInput) =>
    rsvp.guest("post", "travel", travel, session);
  const reason = (res: { status: number; body: { error?: { details?: object[] } } }) => [
    res.status,
    res.body.error?.details?.[0],
  ];
  const changed = [409, { path: "reason", message: "changed" }];
  const ofTeam = async <T>(path: string): Promise<T> =>
    (await rsvp.on(team(), "get", projectId, path)).body.data as T;
  const travelOf = ({ household }: OpenedPage) =>
    ofTeam<HouseholdTravel>(`/travel/homes/${household.id}`);
  const stayOf = ({ household }: OpenedPage) =>
    ofTeam<HouseholdRooms>(`/rooms/homes/${household.id}`);

  beforeAll(async () => {
    on = await startReplies("E2E-Way");
    ({ rsvp, projectId } = on);
  });
  beforeEach(async () => {
    rsvp.forgetTries();
    await asks(true, true);
  });
  afterAll(() => rsvp.suite.close());

  it("asks nothing where the wedding doesn't, and takes nothing it didn't ask", async () => {
    await asks(false, false);
    const page = await on.opened();
    const read = await rsvp.guest("get", "household", undefined, page.session);
    expect(read.body.data).toMatchObject({
      ...{ travel: null, rooms: null },
      wedding: { asksTravel: false, asksRooms: false },
    });
    expect(reason(await replied(page, { arrival: FLIGHT }))).toEqual(changed);
    expect(reason(await replied(page, { stay: ROOM }))).toEqual(changed);
    expect((await replied(page)).status).toBe(200);
  });

  it("goes with the reply, for everybody who comes, and the team reads it at once", async () => {
    const page = await on.opened({ maxAdditionalGuests: 1 });
    const answers = [
      { functionId: on.haldi, isComing: false },
      { functionId: on.sangeet, isComing: true },
    ];
    const tara = { firstName: "Tara", ageBand: "child", age: 6, dietaryPreference: "veg", answers };
    const travel = { arrival: FLIGHT, departure: HOME, stay: ROOM };
    const reply = on.replyOf(page.household, { travel, added: [tara as never] });
    const res = await on.send(page.session, reply);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const people = ["Asha", "Kabir", "Tara"];
    const shown = res.body.data as RsvpHousehold;
    expect(shown.travel).toEqual({
      arrival: [{ ...TOLD, people: expect.arrayContaining(people) }],
      departure: [{ ...HOME, people: expect.arrayContaining(people) }],
    });
    // What they wished for is the hospitality team's, and does not come back to the page.
    expect(shown.rooms).toEqual({ needsRoom: "yes", kept: [] });
    expect(JSON.stringify(shown)).not.toContain("ground floor");

    const { journeys } = await travelOf(page);
    expect(journeys).toMatchObject([
      { direction: "arrival", ...TOLD, from: null, to: null, notes: null, status: "planned" },
      { direction: "departure", ...HOME },
    ]);
    expect(journeys[0]?.people.map(({ name }) => name).sort()).toEqual([
      "Asha Sen",
      "Kabir Sen",
      "Tara",
    ]);
    expect(await stayOf(page)).toMatchObject(ROOM);
    const events = await rsvp.suite.prisma.auditEvent.findMany({
      where: { projectId, actorType: "guest_token", entityType: "travel_segment" },
    });
    expect(events).toHaveLength(2);
    expect(events.every(({ actorUserId }) => actorUserId === null)).toBe(true);

    // The same reply again, over a bad line, writes nothing twice (AC-26.1).
    expect((await on.send(page.session, reply)).status).toBe(200);
    expect((await travelOf(page)).journeys).toHaveLength(2);
  });

  it("leaves whoever does not come off the journey, and needs somebody who does", async () => {
    const page = await on.opened();
    const [asha, kabir] = on.replyOf(page.household).guests;
    const no = (guest: typeof asha) => ({
      ...guest!,
      answers: guest!.answers.map((answer) => ({ ...answer, isComing: false })),
    });
    const travel = { arrival: FLIGHT };
    const nobody = on.replyOf(page.household, { travel, guests: [no(asha), no(kabir)] });
    expect(reason(await on.send(page.session, nobody))).toEqual(changed);
    expect(await on.repliesOf(page.household)).toEqual([]);
    const one = on.replyOf(page.household, { travel, guests: [asha!, no(kabir)] });
    const { travel: shown } = (await on.send(page.session, one)).body.data as RsvpHousehold;
    expect(shown?.arrival).toEqual([{ ...TOLD, people: ["Asha"] }]);
  });

  describe("after the reply", () => {
    it("is told later through the same link, once each way (AC-10.13)", async () => {
      const page = await on.opened();
      expect(reason(await tell(page, { arrival: FLIGHT }))).toEqual(changed);
      expect((await replied(page)).status).toBe(200);
      const told = await tell(page, { arrival: FLIGHT });
      expect(told.status, JSON.stringify(told.body)).toBe(200);
      expect(told.body.data.travel).toMatchObject({ arrival: [TOLD], departure: [] });

      // The same press again stands; another flight is the team's to change.
      expect((await tell(page, { arrival: FLIGHT })).status).toBe(200);
      const other = { arrival: { ...FLIGHT, number: "AI 645" } };
      expect(reason(await tell(page, other))).toEqual(changed);
      expect((await tell(page, { departure: HOME, stay: ROOM })).status).toBe(200);
      expect((await travelOf(page)).journeys).toHaveLength(2);
      expect(reason(await tell(page, { stay: { needsRoom: "no" } }))).toEqual(changed);
      expect(await stayOf(page)).toMatchObject(ROOM);
      expect((await tell(page, {})).status).toBe(400);
    });

    it("shows what the team wrote down for them, and asks it no more", async () => {
      const page = await on.opened();
      await replied(page);
      const { household } = page;
      const written = await rsvp.on(team(), "post", projectId, "/travel", {
        ...{ householdId: household.id, guestIds: [household.guests[0]?.id] },
        ...{ direction: "arrival", mode: "road", number: null, from: "Jaipur", to: null },
        ...{
          date: `${YEAR}-11-20`,
          time: null,
          needsPickup: false,
          notes: "Dadi is slow on steps",
        },
      });
      expect(written.status, JSON.stringify(written.body)).toBe(201);
      const read = await rsvp.guest("get", "household", undefined, page.session);
      expect(read.body.data.travel.arrival).toEqual([
        {
          ...{ mode: "road", number: null, date: `${YEAR}-11-20`, time: null, needsPickup: false },
          people: ["Asha"],
        },
      ]);
      expect(JSON.stringify(read.body)).not.toMatch(/Dadi|Jaipur/);
      expect(reason(await tell(page, { arrival: FLIGHT }))).toEqual(changed);
    });
  });

  it.each([
    ["a month too early", { arrival: { ...FLIGHT, date: `${YEAR}-10-19` } }, "arrival"],
    ["after the wedding is over", { arrival: { ...FLIGHT, date: `${YEAR}-11-23` } }, "arrival"],
    ["home before it begins", { departure: { ...HOME, date: `${YEAR}-11-19` } }, "departure"],
  ])("does not take a day %s", async (_what, travel, way) => {
    const page = await on.opened();
    const res = await replied(page, travel);
    expect([res.status, res.body.error.details[0].path]).toEqual([400, `travel.${way}.date`]);
    expect(await on.repliesOf(page.household)).toEqual([]);
  });

  it("has no number and no car for somebody who drives", async () => {
    const page = await on.opened();
    const res = await replied(page, { arrival: { ...FLIGHT, mode: "road" } });
    expect(res.body.data.travel.arrival).toMatchObject([
      { mode: "road", number: null, needsPickup: false },
    ]);
  });

  it("shows the rooms the hospitality team has confirmed, with nobody else's name (AC-11.2)", async () => {
    const [page, other] = [await on.opened(), await on.opened()];
    const { prisma } = rsvp.suite;
    const { id: categoryId } = await prisma.hotelRoomCategory.findFirstOrThrow({
      where: { hotel: { slug: LAKE }, deletedAt: null, maxOccupancy: 2 },
    });
    const nights = { checkIn: `${YEAR}-11-19`, checkOut: `${YEAR}-11-22` };
    const added = await rsvp.on(team(), "post", projectId, "/rooms", {
      ...{ categoryId, numbers: ["114"], ...nights, wing: null, floor: null, extraBeds: 0 },
      ...{ isStepFree: false, isApart: true, keptFor: null, notes: "By the lift" },
    });
    expect(added.status, JSON.stringify(added.body)).toBe(201);
    const [{ id: roomId }] = added.body.data.rooms as [{ id: string }];
    const guestIds = [page.household.guests[0]?.id, other.household.guests[1]?.id];
    const put = await rsvp.on(team(), "put", projectId, `/rooms/${roomId}/people`, { guestIds });
    expect(put.status, JSON.stringify(put.body)).toBe(200);

    const rooms = async () =>
      (await rsvp.guest("get", "household", undefined, page.session)).body.data.rooms;
    expect(await rooms()).toEqual({ needsRoom: "unknown", kept: [] });
    await prisma.roomAllocation.update({ where: { id: roomId }, data: { status: "confirmed" } });
    const { name: hotel } = await prisma.hotel.findFirstOrThrow({ where: { slug: LAKE } });
    expect(await rooms()).toEqual({
      needsRoom: "unknown",
      kept: [{ hotel, ...nights, people: ["Asha"] }],
    });
  });
});
