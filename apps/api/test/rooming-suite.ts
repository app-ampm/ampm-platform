import { expect } from "vitest";

import type {
  Household,
  RoomBlockCreateInput,
  RoomOnBoard,
  RoomsAddInput,
  WeddingRooming,
} from "@ampm/core";

import { LAKE } from "./functions-suite.js";
import { startGuests, type GuestsSuite } from "./guests-suite.js";
import { YEAR, type Login } from "./weddings-suite.js";

type Method = Parameters<GuestsSuite["on"]>[1];
type Response = ReturnType<GuestsSuite["on"]>;

/** The nights of a suite wedding's rooms, unless a test says otherwise. */
export const NIGHTS = { checkIn: `${YEAR}-11-19`, checkOut: `${YEAR}-11-22` } as const;

/** The guests suite with a hospitality team, and rooms at the Lake Pavilion to put people in. */
export interface RoomingSuite extends GuestsSuite {
  readonly hospitality: Login;
  /** Two kinds of room at the Lake Pavilion: one that sleeps two, and one that sleeps three. */
  readonly double: string;
  readonly lakeView: string;
  /** A new wedding with both teams on it, and so many double rooms held; the id of its sangeet beside it. */
  hosted(name: string, rooms?: number): Promise<{ readonly id: string; readonly sangeet: string }>;
  hold(projectId: string, extra?: Partial<RoomBlockCreateInput>): Response;
  /** One request on the board, `path` being what follows `/rooms`. */
  board(subject: string, method: Method, projectId: string, path?: string, body?: object): Response;
  /** Puts rooms on it with these numbers, as its RSVP team. */
  rooms(
    projectId: string,
    numbers: string[],
    extra?: Partial<RoomsAddInput>,
  ): Promise<RoomOnBoard[]>;
  read(projectId: string, subject?: string): Promise<WeddingRooming>;
  /** A household whose people all come to the sangeet. */
  coming(
    wedding: { readonly id: string; readonly sangeet: string },
    name: string,
    people: Household["guests"][number]["firstName"][],
  ): Promise<{ readonly id: string; readonly guestIds: string[] }>;
}

/**
 * Starts the guests suite (`startGuests`) with what the suites of the rooming board share.
 *
 * @example
 * let rooming: RoomingSuite;
 * beforeAll(async () => (rooming = await startRooming("E2E-Rooming")));
 */
export async function startRooming(tag: string): Promise<RoomingSuite> {
  const guests = await startGuests(tag);
  const { prisma } = guests.suite;
  const hospitality = await guests.suite.staff("hospitality", "hospitality");
  const hotel = await prisma.hotel.findFirstOrThrow({
    where: { slug: LAKE },
    select: { rooms: { where: { deletedAt: null }, select: { id: true, maxOccupancy: true } } },
  });
  const sleeping = (people: number): string => {
    const kind = hotel.rooms.find(({ maxOccupancy }) => maxOccupancy === people);
    if (!kind) throw new Error(`no room sleeps ${people}`);
    return kind.id;
  };
  const double = sleeping(2);
  const lakeView = sleeping(3);
  const hold: RoomingSuite["hold"] = (projectId, extra = {}) =>
    guests.on("local:pm", "post", projectId, "/room-blocks", {
      ...{ categoryId: double, ...NIGHTS, rooms: 5, status: "held" },
      ...{ releaseBy: null, familyRate: null, notes: null },
      ...extra,
    });
  const board: RoomingSuite["board"] = (subject, method, projectId, path = "", body) =>
    guests.on(subject, method, projectId, `/rooms${path}`, body);

  return {
    ...guests,
    hospitality,
    double,
    lakeView,
    hold,
    board,
    hosted: async (name, rooms = 5) => {
      const id = await guests.guestWedding(name, hospitality);
      if (rooms > 0) expect((await hold(id, { rooms })).status).toBe(201);
      return { id, sangeet: (await guests.add(id)).id };
    },
    rooms: async (projectId, numbers, extra = {}) => {
      const body = { ...EMPTY_ROOM, categoryId: double, numbers, ...extra };
      const res = await board(guests.rsvp.subject, "post", projectId, "", body);
      expect(res.status, JSON.stringify(res.body)).toBe(201);
      return res.body.data.rooms;
    },
    read: async (projectId, subject = guests.rsvp.subject) =>
      (await board(subject, "get", projectId)).body.data,
    coming: async ({ id, sangeet }, name, people) => {
      const [first = "Asha", ...others] = people;
      const home = await guests.household(id, {
        name,
        guests: [{ firstName: first }, ...others.map((firstName) => ({ firstName }))],
      });
      const guestIds = home.guests.map((guest) => guest.id);
      for (const guestId of guestIds) await guests.answer(id, guestId, sangeet, "attending");
      return { id: home.id, guestIds };
    },
  };
}

/** A room about which nothing is said but its nights. */
export const EMPTY_ROOM = {
  ...NIGHTS,
  wing: null,
  floor: null,
  extraBeds: 0,
  isStepFree: false,
  isApart: false,
  keptFor: null,
  notes: null,
} as const;
