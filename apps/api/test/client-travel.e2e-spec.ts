import {
  indiaDay,
  type ClientHouseholdTravel,
  type ClientTravel,
  type Journey,
  type JourneyAddInput,
} from "@ampm/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startRooming, type RoomingSuite } from "./rooming-suite.js";
import type { Login } from "./weddings-suite.js";

const TODAY = indiaDay(new Date());

/** How a wedding's guests come and go home, as its family reads it (CP-31, CP-32, D-391). */
describe("A wedding's travel, as its family reads it (e2e)", () => {
  let rooming: RoomingSuite;
  let riya: Login;
  let hospitality: string;
  let wedding: { readonly id: string; readonly sangeet: string };
  let kapoor: { readonly id: string; readonly guestIds: string[] };

  const read = (subject: string, path = "", id = wedding.id) =>
    rooming.suite.call(subject, "get", `/projects/weddings/${id}/travel${path}`);
  const numbers = async () => ((await read(riya.subject)).body.data as ClientTravel).numbers;
  const homeOf = async (id: string) =>
    (await read(riya.subject, `/households/${id}`)).body.data as ClientHouseholdTravel;
  const comes = async (extra: Partial<JourneyAddInput> = {}): Promise<Journey> => {
    const journey = {
      ...{ householdId: kapoor.id, direction: "arrival", mode: "flight", number: "6E 2131" },
      ...{ from: "Mumbai", to: "Udaipur", date: TODAY, time: "10:40", needsPickup: true },
      ...{ notes: "Six suitcases", guestIds: kapoor.guestIds, ...extra },
    };
    const res = await rooming.on(hospitality, "post", wedding.id, "/travel", journey);
    expect(res.status, JSON.stringify(res.body)).toBe(201);
    return res.body.data.journeys[0];
  };

  beforeAll(async () => {
    rooming = await startRooming("E2E-FamilyTravel");
    hospitality = rooming.hospitality.subject;
    wedding = await rooming.hosted("Travel", 0);
    riya = await rooming.suite.family("riya", wedding.id);
    kapoor = await rooming.coming(wedding, "Kapoor family", ["Rohan", "Meera"]);
    await rooming.coming(wedding, "Iyer family", ["Lata"]);
  });
  afterAll(async () => rooming.suite.close());

  it("is nothing until AMPM shows the family its guests", async () => {
    expect(await numbers()).toBeNull();
    expect((await read(riya.subject, `/households/${kapoor.id}`)).status).toBe(404);
    await rooming.showFamily(wedding.id);
    expect(await numbers()).toEqual({ told: 0, untold: 3, here: 0, days: [] });
    expect(await homeOf(kapoor.id)).toEqual({ standing: "waiting", journeys: [] });
  });

  it("has the day, who is here, and nothing the team keeps for itself", async () => {
    const journey = await comes();
    expect(await numbers()).toEqual({
      ...{ told: 2, untold: 1, here: 0 },
      days: [{ date: TODAY, arriving: 2, leaving: 0 }],
    });
    const arrived = { isHere: true };
    await rooming.on(hospitality, "post", wedding.id, `/travel/${journey.id}/arrived`, arrived);
    expect((await numbers())?.here).toBe(2);
    const home = await homeOf(kapoor.id);
    expect(home).toEqual({
      standing: "here",
      journeys: [
        {
          ...{ id: journey.id, direction: "arrival", mode: "flight", city: "Mumbai" },
          ...{ date: TODAY, time: "10:40", isHere: true, people: ["Rohan", "Meera"] },
        },
      ],
    });
  });

  it("is theirs alone, and not there while the guests are switched off", async () => {
    const other = await rooming.hosted("Other");
    const theirs = await rooming.suite.family("other", other.id);
    expect((await read(theirs.subject)).status).toBe(404);
    expect((await read(theirs.subject, `/households/${kapoor.id}`)).status).toBe(404);
    expect((await read(hospitality)).status).toBe(404);
    await rooming.guestList(false);
    expect((await read(riya.subject)).status).toBe(404);
    await rooming.guestList(true);
  });
});
