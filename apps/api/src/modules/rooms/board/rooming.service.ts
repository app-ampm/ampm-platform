import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  nightsMeet,
  ROOMS_ON_BOARD_MOST,
  roomStayFaults,
  type RoomOnBoard,
  type RoomsAddRequest,
  type RoomStatusRequest,
  type RoomUpdateRequest,
  type WeddingRooming,
} from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import { changesOf, isChanged } from "../../../common/changes.js";
import type { Access } from "../../../common/request-context.js";
import { storedDay } from "../../../db/stored-times.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { listReach } from "../../../policy/list-reach.js";
import { toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { fullName } from "../../guests/guest-name.js";
import { answersInReach } from "../../guests/guest-reach.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { TRAVEL } from "../../travel/travel-keys.js";
import { ROOM } from "../room-keys.js";
import { RoomKinds } from "../room-kinds.service.js";
import { assertBeds, RoomChanges, type BoardWrite } from "./room-changes.service.js";
import { RoomCover } from "./room-cover.service.js";
import { daysWithoutRoom } from "./days-without-room.js";
import { RoomingRepository, type Journey, type RoomRow } from "./rooming.repository.js";
import {
  inBoardOrder,
  isSameRoom,
  noneLeftText,
  roomAsSent,
  roomToStore,
  stayOf,
  toRoomOnBoard,
  type NumberedRoom,
  type RoomSent,
} from "./rooming.view.js";

type Tx = Prisma.TransactionClient;

/** Which room of which wedding. */
export interface RoomAt {
  readonly projectId: string;
  readonly roomId: string;
}

function assertStay(room: Pick<RoomSent, "checkIn" | "checkOut">): void {
  const faults = roomStayFaults(room);
  if (faults.length > 0) throw errors.validation(faults);
}

/**
 * The rooms on a wedding's rooming board (TW-55, Q19, D-383): which they are, for which nights, whom one is kept back
 * for, and how far each has come. The team puts them there; the app gives out none by itself. Who is in one is
 * `RoomPeople`'s.
 */
@Injectable()
export class RoomingBoard {
  constructor(
    private readonly records: WeddingRecords,
    private readonly kinds: RoomKinds,
    private readonly rooms: RoomingRepository,
    private readonly cover: RoomCover,
    private readonly changes: RoomChanges,
  ) {}

  async read(principal: Principal, access: Access, projectId: string): Promise<WeddingRooming> {
    await this.records.require(principal, access, projectId);
    const answers = answersInReach(principal);
    const [hotels, held, rows, journeys] = await Promise.all([
      this.kinds.at(projectId),
      this.cover.held(projectId),
      this.rooms.list(projectId, answers),
      this.journeysFor(principal, projectId),
    ]);
    const rooms = rows.map((row) => toRoomOnBoard(row, answers !== null));
    return {
      hotels,
      held: held.map(({ categoryId, checkIn, checkOut, rooms: count }) => ({
        categoryId,
        checkIn,
        checkOut,
        rooms: count,
      })),
      rooms: inBoardOrder(
        rooms,
        hotels.map(({ id }) => id),
      ),
      daysWithoutRoom: daysWithoutRoom(rooms, journeys),
    };
  }

  /** The journeys still to come, for whoever reads them: how guests travel is a right of its own. */
  private async journeysFor(principal: Principal, projectId: string): Promise<Journey[]> {
    if (listReach(principal, `${TRAVEL}.read`) === null) return [];
    return this.rooms.journeysFrom(projectId, storedDay(indiaDay(new Date())));
  }

  add(
    principal: Principal,
    access: Access,
    projectId: string,
    { numbers, ...room }: RoomsAddRequest,
  ): Promise<RoomOnBoard[]> {
    assertStay(room);
    return this.changes.write(principal, access, projectId, async (tx, actorId) => {
      const places = await this.rooms.places(projectId, tx);
      if (places.length + numbers.length > ROOMS_ON_BOARD_MOST) {
        throw errors.conflict(`A wedding has ${ROOMS_ON_BOARD_MOST} rooms on its board at most`);
      }
      const hotelId = await this.kinds.hotelOf(projectId, room.categoryId, tx);
      const known: NumberedRoom[] = places.map((place) => ({ ...place, ...stayOf(place) }));
      for (const number of numbers) {
        const added = { ...room, hotelId, number };
        assertNewNumber(added, known, "numbers");
        known.push(added);
      }
      const data = numbers.map((number) => roomToStore({ ...room, number }, hotelId));
      const roomIds = await this.rooms.add(projectId, data, actorId, tx);
      await this.cover.assert(projectId, [room.categoryId], noneLeftText, tx);
      for (const [at, roomId] of roomIds.entries()) {
        const after = asRecorded({ ...room, number: numbers[at] ?? null });
        await this.changes.record({ action: "create", projectId, roomId, after }, tx);
      }
      return { roomIds, isUnconfirmed: false };
    });
  }

  update(
    principal: Principal,
    access: Access,
    { projectId, roomId }: RoomAt,
    request: RoomUpdateRequest,
  ): Promise<RoomOnBoard[]> {
    return this.changes.write(principal, access, projectId, async (tx, actorId) => {
      const row = await this.changes.open(projectId, roomId, tx);
      const before = roomAsSent(row);
      const changed = changesOf<RoomUpdateRequest>(before, request);
      if (!isChanged(changed)) return { roomIds: [roomId], isUnconfirmed: false };
      const after: RoomSent = { ...before, ...changed.after };
      assertStay(after);
      const isMoved = after.categoryId !== before.categoryId;
      const hotelId = isMoved
        ? await this.kinds.hotelOf(projectId, after.categoryId, tx)
        : row.hotelId;
      await this.assertFits(projectId, { row, after, hotelId }, tx);
      await this.rooms.update(roomId, roomToStore(after, hotelId), actorId, tx);
      await this.cover.assert(projectId, [after.categoryId], noneLeftText, tx);
      const images = { before: asRecorded(before), after: asRecorded(after) };
      await this.changes.record({ action: "update", projectId, roomId, ...images }, tx);
      // What the team wrote down about it changes nothing the hospitality team said yes to.
      const isOnlyNotes = Object.keys(changed.after).every((field) => field === "notes");
      const isUnconfirmed =
        !isOnlyNotes &&
        (await this.changes.settle(principal, { projectId, row, isEmpty: false }, tx));
      return { roomIds: [roomId], isUnconfirmed };
    });
  }

  /** Confirms rooms, has them looked at again, or takes them off the board: all of them, or none. */
  setStatus(
    principal: Principal,
    access: Access,
    projectId: string,
    { roomIds, status }: RoomStatusRequest,
  ): Promise<RoomOnBoard[]> {
    const caller = toPolicyPrincipal(principal);
    return this.changes.write(principal, access, projectId, async (tx, actorId) => {
      const rows = await this.rooms.some(projectId, roomIds, null, tx);
      if (rows.length !== roomIds.length) throw errors.notFound("One of these rooms is gone");
      const moving = rows.filter((row) => row.status !== status);
      for (const row of moving) {
        if (!hasTransition(ROOM, row.status, status)) {
          throw errors.conflict("One of these rooms cannot be changed any more");
        }
        if (!canTransition(caller, ROOM, row.status, status, { projectId })) {
          throw errors.forbidden();
        }
        if (status === "confirmed" && row.occupants.length === 0 && row.keptFor === null) {
          throw errors.conflict("One of these rooms has nobody in it yet");
        }
      }
      const ids = moving.map(({ id }) => id);
      await this.rooms.setStatus(ids, status, actorId, tx);
      for (const row of moving) {
        const images = { before: { status: row.status }, after: { status } };
        await this.changes.record({ action: "update", projectId, roomId: row.id, ...images }, tx);
      }
      return { roomIds, isUnconfirmed: false } satisfies BoardWrite;
    });
  }

  /** Refuses a room that would then be another one, be too small for its people, or meet a room one of them has. */
  private async assertFits(
    projectId: string,
    { row, after, hotelId }: { row: RoomRow; after: RoomSent; hotelId: string },
    tx: Tx,
  ): Promise<void> {
    const people = row.occupants.map(({ guest }) => guest);
    if (after.keptFor !== null && people.length > 0) {
      const message = "Somebody is in it. Take them out first.";
      throw errors.validation([{ path: "keptFor", message }]);
    }
    const places = await this.rooms.places(projectId, tx);
    const others = places
      .filter(({ id }) => id !== row.id)
      .map((place) => ({ ...place, ...stayOf(place) }));
    assertNewNumber({ ...after, hotelId }, others, "number");
    if (people.length === 0) return;
    const kinds = (await this.kinds.at(projectId)).flatMap((hotel) => hotel.kinds);
    const sleeps =
      kinds.find(({ id }) => id === after.categoryId)?.sleeps ?? row.category.maxOccupancy;
    assertBeds(people, { sleeps, extraBeds: after.extraBeds });
    const ids = people.map(({ id }) => id);
    for (const other of await this.rooms.roomsOf(projectId, ids, row.id, tx)) {
      if (!nightsMeet(after, roomAsSent(other))) continue;
      const guest = other.occupants.map((each) => each.guest).find(({ id }) => ids.includes(id));
      throw errors.conflict(
        `${guest ? fullName(guest) : "Somebody in it"} has another room on one of these nights`,
      );
    }
  }
}

/** Refuses (400) a number that another room of the hotel has on one of these nights. */
function assertNewNumber(
  room: NumberedRoom,
  others: readonly NumberedRoom[],
  path: "number" | "numbers",
): void {
  if (!others.some((other) => isSameRoom(room, other))) return;
  const message = `Room ${room.number} is on the board for these nights already`;
  throw errors.validation([{ path, message }]);
}

/** A room as the audit log keeps it: that it is kept back, and not for whom. */
const asRecorded = ({ keptFor, notes, ...room }: RoomSent) => ({
  ...room,
  isKept: keptFor !== null,
  hasNotes: notes !== null,
});
