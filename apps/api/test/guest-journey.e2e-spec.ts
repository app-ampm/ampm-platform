import type {
  ClientGuests,
  ClientTravel,
  DriversSheetFile,
  HeadcountNeeds,
  HomesToCallPage,
  HomesWithoutRoomPage,
  Household,
  RoomingListFile,
  RoomsChanged,
  WeddingCars,
  WeddingGivenNumbers,
  WeddingRoomingLists,
  WeddingTravel,
} from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { readWorkbook } from "../src/common/workbook/testing/read-workbook.js";
import { GuestReminderRuns } from "../src/modules/guests/messages/guest-reminder-runs.service.js";
import { LAKE } from "./functions-suite.js";
import {
  FLIGHT,
  HOME,
  NIGHTS,
  replyOf,
  startJourney,
  type JourneySuite,
} from "./guest-journey-suite.js";
import { todayAt, type MessagesSuite } from "./guest-messages-suite.js";
import { EMPTY_ROOM } from "./rooming-suite.js";
import { secretOf } from "./rsvp-suite.js";
import { WEDDINGS } from "./weddings-suite.js";

const PM = "local:pm";
const DAY = 24 * 60 * 60 * 1000;
/** What the family would pay for a room: a sum that is nowhere else. */
const FAMILY_RATE = 1_876_500;

/**
 * Flows 7 and 8 from end to end (phase 3 slice 8a): a family's file becomes the list, the invitation goes out, the guests
 * answer from their own pages or on the phone, and the hotel, the caterer and the drivers get their lists. One wedding,
 * one step after the other; every person in it is invented.
 */
describe("The guests' journey, from the list to the cars (e2e)", () => {
  let on: JourneySuite;
  let guests: MessagesSuite;
  let id: string;
  let sangeet: string;
  let haldi: string;
  let team: string;
  let host: string;
  let homes: ReadonlyMap<string, Household>;
  /** The sessions of the two households that answer from their own pages. */
  let kapoorPage: string;
  let raoPage: string;

  const home = (name: string): Household => {
    const found = homes.get(name);
    if (!found) throw new Error(`no household ${name}`);
    return found;
  };

  beforeAll(async () => {
    on = await startJourney("E2E-Journey");
    ({ guests, id, sangeet, haldi } = on);
    team = guests.rsvp.subject;
    host = on.host.subject;
  });
  afterAll(() => guests.suite.close());

  it("1. the family's file becomes the list, with who is asked to what", async () => {
    homes = await on.bringIn();
    expect([...homes.keys()].sort()).toEqual(["Kapoor family", "Rao family", "Sen family"]);
    expect(await on.comes(sangeet)).toMatchObject({ invited: 6, coming: 0, noReply: 6 });
    expect(await on.comes(haldi)).toMatchObject({ invited: 3 });
  });

  it("2. the invitation the family agreed to goes out, by email and by hand", async () => {
    const invitationId = await guests.invitation(id);
    const batch = await guests.send(id, { invitationId, channel: "email" });
    expect(batch.counts).toMatchObject({ homes: 3, sent: 2, byHand: 1 });
    expect(guests.emails.map(({ address }) => address).sort()).toEqual([
      "bina@example.com",
      "meera@example.com",
    ]);
    // A home with a number alone: somebody of the team sends the words from their own phone.
    const byHand = (await guests.messages(id, "&status=by_hand")).get("Rao family");
    const { text } = (await guests.byHand(id, byHand?.id ?? "")).body.data;
    expect(text).toMatch(/\/rsvp#k=rvl_/);
    expect((await guests.byHand(id, byHand?.id ?? "", { outcome: "sent" })).status).toBe(200);
  });

  it("3. a household answers from its email, with how it comes and that it needs a room", async () => {
    const email = guests.emails.find(({ address }) => address === "meera@example.com");
    const { sessionToken } = await guests.start(secretOf({ url: email?.variables["link"] ?? "" }));
    kapoorPage = sessionToken;
    await on.ok(guests.guest("post", "confirm", {}, kapoorPage));
    const page = await on.pageOf(kapoorPage);
    expect(page.guests.map(({ firstName }) => firstName)).toEqual(["Meera", "Rohan", "Tara"]);
    const travel = {
      ...{ arrival: FLIGHT, departure: HOME },
      stay: { needsRoom: "yes", wishes: "Tara sleeps with us" },
    };
    const reply = { ...replyOf(page), travel };
    await on.ok(guests.guest("post", "reply", reply, kapoorPage));
    expect((await on.pageOf(kapoorPage)).sentAt).not.toBeNull();
  });

  it("4. a household finds itself by its side's link, and one of them stays at home", async () => {
    const link = await guests.link(id, { scope: "side", side: "bride" });
    const found = await guests.find(link.secret, { name: "Raj Rao", phone: "98200 55502" });
    if (found.result !== "found") throw new Error("the Rao family was not found");
    raoPage = found.sessionToken;
    await on.ok(guests.guest("post", "confirm", {}, raoPage));
    const reply = replyOf(await on.pageOf(raoPage), ["Nisha"]);
    expect((await guests.guest("post", "reply", reply, raoPage)).status).toBe(200);
    expect(await on.comes(sangeet)).toMatchObject({ coming: 4, notComing: 1, noReply: 1 });
  });

  it("5. the one that stays quiet is reminded, then rung, and answers on the phone", async () => {
    const invitationId = await guests.invitation(id, { type: "reminder", title: "A reminder" });
    await on.does(team, "/guest-reminders", { invitationId }, "put");
    guests.emails.length = 0;
    guests.setTime(new Date(todayAt("09:02").getTime() + 7 * DAY));
    await guests.suite.app.get(GuestReminderRuns).run();
    expect(guests.emails.map(({ address }) => address)).toEqual(["bina@example.com"]);

    guests.setTime(new Date(todayAt("12:00").getTime() + 16 * DAY));
    const toCall = await on.reads<HomesToCallPage>("/guest-calls");
    expect(toCall.items.map(({ household }) => household.name)).toEqual(["Sen family"]);
    const bina = home("Sen family").guests[0]?.id;
    const answers = [
      { guestId: bina, functionId: sangeet, status: "attending" },
      { guestId: bina, functionId: haldi, status: "not_attending" },
    ];
    const call = { outcome: "answered", answers };
    await on.does(team, `/households/${home("Sen family").id}/calls`, call);
    expect((await on.reads<HomesToCallPage>("/guest-calls")).items).toEqual([]);
    guests.setTime("12:00");
  });

  it("6. the numbers are right for the team, the family and the hotel", async () => {
    expect(await on.comes(sangeet)).toMatchObject({
      ...{ invited: 6, coming: 5, notComing: 1, maybe: 0, noReply: 0, children: 1 },
      diets: expect.arrayContaining([
        { diet: "veg", guests: 3 },
        { diet: "jain", guests: 1 },
        { diet: "non_veg", guests: 1 },
      ]),
    });
    expect(await on.comes(haldi)).toMatchObject({ coming: 2, notComing: 1 });
    const { guests: needs } = await on.reads<HeadcountNeeds>("/guests/headcount/needs");
    expect(needs).toMatchObject([{ firstName: "Rohan", allergiesText: "Peanuts" }]);

    await guests.showFamily(id);
    const { numbers } = await on.familyReads<ClientGuests>("/guests");
    expect(numbers?.people).toEqual({ invited: 6, coming: 5, notComing: 1, waiting: 0 });

    const given = {
      ...{ functionId: sangeet, givenTo: "The hotel, banquets", after: null },
      diets: [
        { diet: "veg", guests: 3 },
        { diet: "jain", guests: 1 },
        { diet: "non_veg", guests: 1 },
      ],
      ...{ children: 1, infants: 0 },
    };
    const { functions } = await on.does<WeddingGivenNumbers>(PM, "/given-numbers", given);
    expect(functions.find((fn) => fn.id === sangeet)?.given).toHaveLength(1);
  });

  it("7. rooms are held, given and confirmed, and the hotel gets its list", async () => {
    const { rooms: kinds } = await guests.suite.prisma.hotel.findFirstOrThrow({
      where: { slug: LAKE },
      select: { rooms: { where: { deletedAt: null, maxOccupancy: 3 }, select: { id: true } } },
    });
    const categoryId = kinds[0]?.id ?? "";
    const block = { categoryId, ...NIGHTS, rooms: 2, status: "held", releaseBy: null };
    const rates = { familyRate: { minor: FAMILY_RATE, currency: "INR" }, notes: "By the lake" };
    await on.does(PM, "/room-blocks", { ...block, ...rates });
    const waiting = await on.reads<HomesWithoutRoomPage>("/rooms/waiting", host);
    expect(waiting.items.find(({ needsRoom }) => needsRoom === "yes")).toMatchObject({
      household: { name: "Kapoor family" },
      wishes: "Tara sleeps with us",
    });

    const added = await on.does<RoomsChanged>(host, "/rooms", {
      ...EMPTY_ROOM,
      ...{ ...NIGHTS, categoryId, numbers: ["211"], notes: "Quiet couple next door" },
    });
    const room = added.rooms[0]?.id ?? "";
    const guestIds = home("Kapoor family").guests.map((guest) => guest.id);
    await on.does(host, `/rooms/${room}/people`, { guestIds }, "put");
    await on.does(host, "/rooms/status", { roomIds: [room], status: "confirmed" });

    const { hotels } = await on.reads<WeddingRoomingLists>("/rooming-lists", host);
    const hotelId = hotels[0]?.hotel.id;
    const file = await on.does<RoomingListFile>(host, "/rooming-lists", { hotelId });
    const [sheet] = await readWorkbook(Buffer.from(file.workbook, "base64"));
    expect(sheet?.rows).toMatchObject([
      { Guests: "Meera Kapoor, Rohan Kapoor, Tara Kapoor", Arrives: NIGHTS.checkIn },
    ]);
    const givenTo = { givenTo: "Reservations" };
    await on.does(host, `/rooming-lists/${file.listId}/given`, givenTo);
    // The guests read where they sleep on their own page.
    expect((await on.pageOf(kapoorPage)).rooms?.kept).toMatchObject([
      { hotel: "The Lake Pavilion", ...NIGHTS, people: ["Meera", "Rohan", "Tara"] },
    ]);
  });

  it("8. a car meets them, and the team sees when their flight moves", async () => {
    const { journeys } = await on.reads<WeddingTravel>("/travel", host);
    const arrival = journeys.find(({ direction }) => direction === "arrival");
    expect(arrival).toMatchObject({ number: "6E 2131", needsPickup: true });
    const van = { name: "Van 1", seats: 6, registration: "RJ 27 AB 1234" };
    const driver = { driverName: "Suresh", driverPhone: "+919820055599" };
    const { cars } = await on.does<WeddingCars>(host, "/cars", { ...van, ...driver });
    const guestIds = arrival?.people.map(({ guestId }) => guestId) ?? [];
    expect(guestIds).toHaveLength(3);
    const ride = {
      ...{ carId: cars[0]?.id, guestIds, direction: "arrival", notes: null },
      ...{ date: FLIGHT.date, time: FLIGHT.time, minutes: 60 },
    };
    await on.does(host, "/cars/rides", ride);
    const day = { date: FLIGHT.date };
    const sheet = await on.does<DriversSheetFile>(host, "/cars/drivers-sheet", day);
    expect(sheet.rideCount).toBe(1);
    expect(Buffer.from(sheet.pdf, "base64").subarray(0, 5).toString()).toBe("%PDF-");

    // The flight is moved: the car's people are marked until it goes at the new time.
    const changed = await guests.on(team, "patch", id, `/travel/${arrival?.id}`, { time: "16:20" });
    expect(changed.status).toBe(200);
    const { rides } = await on.reads<WeddingCars>("/cars", host);
    expect(rides[0]?.people.map(({ change }) => change)).toEqual(["moved", "moved", "moved"]);
    await on.does(host, `/cars/rides/${rides[0]?.id}`, { ...ride, time: "16:20" }, "put");
    const settled = (await on.reads<WeddingCars>("/cars", host)).rides[0];
    expect(settled?.people.map(({ change }) => change)).toEqual([null, null, null]);
    const { numbers } = await on.familyReads<ClientTravel>("/travel");
    expect(numbers?.days).toContainEqual({ date: FLIGHT.date, arriving: 3, leaving: 0 });
  });

  it("9. shows the guests and the family nothing that is not theirs", async () => {
    const note = { internalNotes: "Do not seat near the Raos" };
    const kapoor = home("Kapoor family").id;
    await on.does(team, `/households/${kapoor}/notes`, note, "put");
    const family = await Promise.all(
      [
        ...["/guests", "/guests/households", `/guests/households/${kapoor}`],
        ...["/rooms", `/rooms/households/${kapoor}`],
        ...["/travel", `/travel/households/${kapoor}`],
      ].map((path) => on.familyReads<object>(path)),
    );
    const own = await on.pageOf(kapoorPage);
    for (const answer of [...family, own]) {
      const said = JSON.stringify(answer);
      expect(said).not.toMatch(/98200555|example\.com|Peanuts|Raos|Quiet couple|By the lake/);
      expect(said).not.toMatch(new RegExp(`${FAMILY_RATE}|"number":"211"|Suresh|RJ 27`));
    }
    expect(JSON.stringify(own)).not.toMatch(/Raj|Nisha|Bina|Rao family|Sen family/);
    // The family reads no flight number (D-390).
    expect(JSON.stringify(family)).not.toContain(FLIGHT.number);
  });

  it("10. answers nobody who asks for another household by its number", async () => {
    const rao = home("Rao family");
    const asked = await guests.guest(
      "get",
      `household?householdId=${rao.id}`,
      undefined,
      kapoorPage,
    );
    expect(JSON.stringify(asked.body)).not.toMatch(/Raj|Nisha/);
    const page = await on.pageOf(kapoorPage);
    const reply = { ...replyOf(page), guests: replyOf(await on.pageOf(raoPage)).guests };
    const sent = await guests.guest("post", "reply", reply, kapoorPage);
    expect(sent.status).toBe(409);
    expect(await on.comes(sangeet)).toMatchObject({ coming: 5, notComing: 1 });
    // A guest's session opens nothing of the team's or the family's.
    for (const path of [
      `${WEDDINGS}/${id}/households/${rao.id}`,
      `/projects/weddings/${id}/guests/households/${rao.id}`,
    ]) {
      expect((await guests.guest("get", path, undefined, kapoorPage)).status, path).toBe(401);
    }
    const stranger = await guests.suite.family("stranger", await guests.guestWedding("Elsewhere"));
    const theirs = `/projects/weddings/${id}/guests/households/${rao.id}`;
    expect((await guests.suite.call(stranger.subject, "get", theirs)).status).toBe(404);
  });
});
