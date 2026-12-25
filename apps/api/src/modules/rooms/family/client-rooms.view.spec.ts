import { describe, expect, it } from "vitest";

import type { ClientHouseholdDetail, HomeWithoutRoom, RoomOnBoard, RoomPerson } from "@ampm/core";

import type { RoomBlockRow } from "../room-blocks.repository.js";
import { toClientHouseholdRooms, toClientRoomNumbers } from "./client-rooms.view.js";

/* What a wedding's family reads of its rooms (D-385): only what the hospitality team has confirmed. */

const LAKE = { id: "lake", name: "The Lake Pavilion" };
const FORT = { id: "fort", name: "Fort House" };
const HOTELS = [LAKE, FORT];
const SUITE = { id: "suite", name: "Lake-view suite", sleeps: 3 };
const HERITAGE = { id: "heritage", name: "Heritage room", sleeps: 2 };

const person = (guestId: string, extra: Partial<RoomPerson> = {}): RoomPerson => ({
  guestId,
  name: `Guest ${guestId}`,
  ageBand: "adult",
  household: { id: "kapoor", name: "Kapoor" },
  standing: "coming",
  ...extra,
});

const room = (id: string, extra: Partial<RoomOnBoard> = {}): RoomOnBoard => ({
  id,
  hotelId: LAKE.id,
  category: SUITE,
  wing: "Lake wing",
  floor: null,
  number: "211",
  checkIn: "2027-02-11",
  checkOut: "2027-02-15",
  extraBeds: 0,
  isStepFree: false,
  isApart: false,
  keptFor: null,
  notes: "Allergic to lilies",
  status: "confirmed",
  people: [],
  ...extra,
});

const block = (extra: Partial<RoomBlockRow> = {}): RoomBlockRow => ({
  id: "block",
  hotelId: LAKE.id,
  category: { id: SUITE.id, name: SUITE.name, maxOccupancy: SUITE.sleeps },
  dateFrom: new Date("2027-02-11T00:00:00Z"),
  dateTo: new Date("2027-02-15T00:00:00Z"),
  roomsBlocked: 12,
  roomsReleased: 2,
  releaseDeadline: null,
  clientRateAmount: null,
  status: "contracted",
  internalNotes: null,
  ...extra,
});

const home = (needsRoom: HomeWithoutRoom["needsRoom"], people: number): HomeWithoutRoom => ({
  household: { id: `${needsRoom}-${people}`, name: "Rao" },
  people: Array.from({ length: people }, (_unused, at) => ({
    guestId: `${needsRoom}-${at}`,
    name: "Anil Rao",
    ageBand: "adult",
  })),
  needsRoom,
  wishes: "The ground floor, please",
});

const numbers = (given: Partial<Parameters<typeof toClientRoomNumbers>[0]> = {}) =>
  toClientRoomNumbers({ hotels: HOTELS, blocks: [], rooms: [], roomless: [], ...given });

describe("the rooms in numbers", () => {
  it("counts what the hotel holds and not what it was only asked for or got back", () => {
    const asked = block({ id: "asked", status: "requested", roomsBlocked: 30 });
    expect(numbers({ blocks: [block(), asked] })).toMatchObject({
      held: 10,
      given: 0,
      kinds: [{ hotel: LAKE.name, name: SUITE.name, held: 10, given: 0 }],
    });
  });

  it("counts a room once it is confirmed; whoever is in another still has none", () => {
    const rooms = [
      room("sure", { people: [person("1"), person("2", { ageBand: "child" })] }),
      room("unsure", { status: "proposed", people: [person("3")] }),
      room("kept", { keptFor: "the couple" }),
      room("empty"),
      // Its one guest has said no since: nobody is left to sleep in it.
      room("left", { people: [person("4", { standing: "not_coming" })] }),
    ];
    const roomless = [home("yes", 4), home("unknown", 1), home("no", 2)];
    expect(numbers({ blocks: [block()], rooms, roomless })).toMatchObject({
      given: 2,
      guests: 2,
      children: 1,
      waiting: 6,
      elsewhere: 2,
    });
  });

  it("has the kinds by hotel, the main one first, with one that is only booked room by room", () => {
    const rooms = [
      room("a", { hotelId: FORT.id, category: HERITAGE, isApart: true, people: [person("1")] }),
      room("b", { people: [person("2")] }),
    ];
    expect(numbers({ blocks: [block()], rooms }).kinds).toEqual([
      { hotel: LAKE.name, name: SUITE.name, held: 10, given: 1 },
      { hotel: FORT.name, name: HERITAGE.name, held: 0, given: 1 },
    ]);
  });
});

describe("where one household sleeps", () => {
  type Reply = ClientHouseholdDetail["guests"][number]["answers"][number]["reply"];
  const household = (replies: Readonly<Record<string, Reply>>) => ({
    guests: Object.entries(replies).map(([id, reply]) => ({
      id,
      name: `Guest ${id}`,
      answers: [{ id: "sangeet", name: "Sangeet", reply }],
    })),
  });
  const sleeps = (
    replies: Readonly<Record<string, Reply>>,
    rooms: readonly RoomOnBoard[] = [],
    isElsewhere = false,
  ) => toClientHouseholdRooms(household(replies), rooms, { hotels: HOTELS, isElsewhere });

  it("names its own people alone, with no number and no note", () => {
    const shared = room("shared", { people: [person("1"), person("stranger")] });
    expect(sleeps({ "1": "coming" }, [shared])).toEqual({
      standing: "given",
      rooms: [
        {
          id: "shared",
          hotel: LAKE.name,
          kind: SUITE.name,
          checkIn: "2027-02-11",
          checkOut: "2027-02-15",
          people: ["Guest 1"],
        },
      ],
    });
  });

  it("waits while anybody of it who comes has none, or while theirs is not confirmed", () => {
    const one = room("one", { people: [person("1")] });
    expect(sleeps({ "1": "coming", "2": "coming" }, [one]).standing).toBe("waiting");
    expect(sleeps({ "1": "coming", "2": "not_coming" }, [one]).standing).toBe("given");
    expect(sleeps({ "1": "coming" }, [{ ...one, status: "proposed" }])).toEqual({
      standing: "waiting",
      rooms: [],
    });
  });

  it("says when it sleeps elsewhere, and when nobody of it comes", () => {
    expect(sleeps({ "1": "coming" }, [], true).standing).toBe("elsewhere");
    expect(sleeps({ "1": "not_coming" }).standing).toBe("nobody");
    expect(sleeps({ "1": "waiting" }).standing).toBe("nobody");
  });
});
