import type { Guest, WeddingChange, WeddingRoomBlocks } from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { PM, SA } from "./budget-suite.js";
import { startChanges, type ChangesSuite } from "./changes-suite.js";
import { LAKE } from "./functions-suite.js";
import { WEDDINGS, YEAR, type Login } from "./weddings-suite.js";

const HT = "local:ht";

/**
 * What a wedding's new day or place asks of whoever keeps its guests, its menus or its rooms (D-327, D-354, D-378,
 * D-382): one look at all of them, or at those of the function that moved.
 */
describe("Guests in a large change (e2e)", () => {
  let changes: ChangesSuite;
  let rsvp: Login;
  let projectId: string;
  let sangeet: string;

  beforeAll(async () => {
    changes = await startChanges("E2E-GuestMoves");
    const { suite, budget } = changes;
    const value = { weddings: true, guests: true };
    await suite.call(SA, "put", "/admin/configurations/feature.flags", { value });
    projectId = await suite.wedding("Guests");
    rsvp = await suite.staff("rsvp", "rsvp_team", projectId);
    sangeet = await budget.event(projectId, "Sangeet");
  });
  afterAll(() => changes.close());

  const household = async (subject: string, ...names: string[]): Promise<Guest[]> => {
    const guests = names.map((firstName) => ({ firstName }));
    const body = { name: "Sen family", side: "bride", guests };
    const path = `${WEDDINGS}/${projectId}/households`;
    const res = await changes.suite.call(subject, "post", path, body);
    expect(res.status).toBe(201);
    return res.body.data.guests as Guest[];
  };
  const invite = (guestId: string, isInvited = true) =>
    changes.suite.prisma.guestFunctionAttendance.create({
      data: { projectId, guestId, functionId: sangeet, isInvited },
    });
  const newest = async (): Promise<WeddingChange> =>
    (await changes.changes(SA, projectId))[0] as WeddingChange;

  it("asks nothing of a list nobody is on, and then whoever put most of them there", async () => {
    await changes.edit(projectId, { dateTo: `${YEAR}-11-23` }, "", SA);
    expect((await newest()).reviews.map(({ person }) => person.id)).not.toContain(rsvp.userId);

    await household(rsvp.subject, "Asha", "Bela");
    await household(PM, "Chirag");
    await changes.edit(projectId, { dateTo: `${YEAR}-11-24` }, "", SA);
    const look = await changes.look(projectId, await newest(), rsvp.userId);
    expect(look.steps.map(({ title }) => title)).toEqual(["Guest list: 3 people"]);
  });

  it("counts only those asked to the function that moved", async () => {
    const [asha, bela, chirag] = await household(rsvp.subject, "Asha", "Bela", "Chirag");
    const move = (functionDate: string) =>
      changes.edit(projectId, { functionDate }, `/functions/${sangeet}`);
    // Somebody has work on it, so its move is a change whoever its guests are.
    await changes.work(projectId, "Book the band", changes.pmId, { functionId: sangeet });
    await move(`${YEAR}-11-22`);
    expect((await newest()).what).toMatchObject({ kind: "function_date" });
    expect((await newest()).reviews.map(({ person }) => person.id)).not.toContain(rsvp.userId);

    await invite(asha?.id ?? "");
    await invite(bela?.id ?? "", false);
    await move(`${YEAR}-11-23`);
    const look = await changes.look(projectId, await newest(), rsvp.userId);
    expect(look.steps.map(({ title }) => title)).toEqual(["Guest list: 1 person"]);

    await invite(chirag?.id ?? "");
    const path = `${WEDDINGS}/${projectId}/guests/${chirag?.id}`;
    expect((await changes.suite.call(rsvp.subject, "delete", path)).status).toBe(200);
    await move(`${YEAR}-11-24`);
    const again = await changes.look(projectId, await newest(), rsvp.userId);
    expect(again.steps.map(({ title }) => title)).toEqual(["Guest list: 1 person"]);
  });

  it("asks whoever wrote a menu to look at it again, unless it was put away", async () => {
    const { suite } = changes;
    const caterer = await suite.staff("menus", "vendor_coordinator", projectId);
    const brunch = await changes.budget.event(projectId, "Brunch");
    const menu = async (title: string, functionId: string): Promise<string> => {
      const body = { title, functionId, serviceStyle: "buffet" };
      const path = `${WEDDINGS}/${projectId}/menus`;
      const res = await suite.call(caterer.subject, "post", path, body);
      expect(res.status).toBe(201);
      return res.body.data.id;
    };
    await menu("Sangeet dinner", sangeet);
    await menu("Brunch buffet", brunch);
    const away = `${WEDDINGS}/${projectId}/menus/${await menu("Put away", sangeet)}/close`;
    expect((await suite.call(PM, "post", away)).status).toBe(200);

    const looks = async (): Promise<string[]> => {
      const { steps } = await changes.look(projectId, await newest(), caterer.userId);
      return steps.map(({ title }) => title);
    };
    await changes.edit(projectId, { functionDate: `${YEAR}-11-22` }, `/functions/${sangeet}`);
    expect(await looks()).toEqual(["Menu: Sangeet dinner"]);
    await changes.edit(projectId, { dateTo: `${YEAR}-11-26` }, "", SA);
    expect(await looks()).toEqual(["Menu: Sangeet dinner", "Menu: Brunch buffet"]);
  });

  it("asks whoever planned how guests travel, and their cars, to look at it, but not one called off", async () => {
    const { suite } = changes;
    const { id: guestId, familyGroupId: householdId } = await suite.prisma.guest.findFirstOrThrow({
      where: { projectId, deletedAt: null },
      select: { id: true, familyGroupId: true },
    });
    const at = `${WEDDINGS}/${projectId}/travel`;
    const travel = async (direction: string): Promise<string> => {
      const nothing = { number: null, from: null, to: null, time: null, notes: null };
      const way = { direction, mode: "road", date: `${YEAR}-11-19`, needsPickup: false };
      const body = { householdId, guestIds: [guestId], ...way, ...nothing };
      const res = await suite.call(SA, "post", at, body);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      return res.body.data.journeys[0].id;
    };
    await travel("arrival");
    const home = await travel("departure");
    expect((await suite.call(SA, "post", `${at}/${home}/cancel`)).status).toBe(200);
    const cars = `${WEDDINGS}/${projectId}/cars`;
    const van = { name: "Van 1", seats: 6, registration: "", driverName: "", driverPhone: "" };
    const [car] = (await suite.call(SA, "post", cars, van)).body.data.cars;
    const when = { date: `${YEAR}-11-19`, time: "13:05", minutes: 60 };
    const ride = { carId: car.id, direction: "arrival", ...when, notes: null, guestIds: [guestId] };
    expect((await suite.call(SA, "post", `${cars}/rides`, ride)).status).toBe(201);
    await changes.edit(projectId, { dateTo: `${YEAR}-11-28` }, "", SA);
    const { steps } = await changes.look(projectId, await newest(), await suite.userId(SA));
    const titles = steps.map(({ title }) => title);
    expect(titles).toContain("Travel: 1 journey of guests");
    expect(titles).toContain("Cars: 1 ride for guests");
  });

  it("asks whoever held rooms to look at those the hotel still keeps, and whoever gave them out at those", async () => {
    const { suite } = changes;
    const { id: hotelId, name } = await suite.prisma.hotel.findUniqueOrThrow({
      where: { slug: LAKE },
      select: { id: true, name: true },
    });
    const at = `${WEDDINGS}/${projectId}`;
    const placed = await suite.call(PM, "post", `${at}/hotels`, { hotelId, role: "overflow" });
    expect(placed.status).toBe(201);
    const { id: categoryId } = await suite.prisma.hotelRoomCategory.findFirstOrThrow({
      where: { hotelId, deletedAt: null },
      select: { id: true },
    });
    const nights = { checkIn: `${YEAR}-11-20`, checkOut: `${YEAR}-11-23` };
    const hold = async (rooms: number): Promise<string> => {
      const before = await suite.prisma.roomBlock.findMany({ where: { projectId } });
      const known = before.map((block) => block.id);
      const nothing = { releaseBy: null, familyRate: null, notes: null };
      const held = { categoryId, ...nights, ...nothing, rooms, status: "held" };
      const res = await suite.call(HT, "post", `${at}/room-blocks`, held);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      const { blocks } = res.body.data as WeddingRoomBlocks;
      return blocks.find((block) => !known.includes(block.id))?.id ?? "";
    };
    await hold(12);
    const back = await hold(4);
    await suite.call(HT, "patch", `${at}/room-blocks/${back}`, { roomsGivenBack: 4 });
    const empty = { ...nights, wing: null, floor: null, keptFor: null, notes: null, extraBeds: 0 };
    const two = { ...empty, categoryId, numbers: ["1", "2"], isStepFree: false, isApart: false };
    expect((await suite.call(SA, "post", `${at}/rooms`, two)).status).toBe(201);

    await changes.edit(projectId, { dateTo: `${YEAR}-11-27` }, "", SA);
    const look = await changes.look(projectId, await newest(), await suite.userId(HT));
    expect(look.steps.map((step) => step.title)).toEqual([`Rooms: 12 at ${name}`]);
    const theirs = await changes.look(projectId, await newest(), await suite.userId(SA));
    expect(theirs.steps.map((step) => step.title)).toContain("Rooming: 2 rooms given out");
  });
});
