import { Injectable } from "@nestjs/common";
import { errors, nightsMeet, type RoomOnBoard, type RoomPeopleRequest } from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { fullName } from "../../guests/guest-name.js";
import { assertBeds, RoomChanges } from "./room-changes.service.js";
import { RoomingRepository, type RoomRow } from "./rooming.repository.js";
import type { RoomAt } from "./rooming.service.js";
import { roomAsSent } from "./rooming.view.js";

type Tx = Prisma.TransactionClient;

const GONE = "One of these guests is no longer on the list. Look at the list again.";
const idsIn = (row: RoomRow): string[] => row.occupants.map(({ guest }) => guest.id);
const isSameList = (one: readonly string[], other: readonly string[]): boolean =>
  one.length === other.length && one.every((id, at) => id === other[at]);

/**
 * Who sleeps in a room (TW-55, D-383). A room is given its people whole, so two of the team who change it at once never
 * leave half of each. Nobody has two rooms on one night: somebody who has one is moved only when the request says so.
 */
@Injectable()
export class RoomPeople {
  constructor(
    private readonly rooms: RoomingRepository,
    private readonly changes: RoomChanges,
  ) {}

  /** Answers with the room, and with those that somebody left for it. */
  set(
    principal: Principal,
    access: Access,
    { projectId, roomId }: RoomAt,
    { guestIds, isMove }: RoomPeopleRequest,
  ): Promise<RoomOnBoard[]> {
    return this.changes.write(principal, access, projectId, async (tx, actorId) => {
      const row = await this.changes.open(projectId, roomId, tx);
      if (isSameList(idsIn(row), guestIds)) return { roomIds: [roomId], isUnconfirmed: false };
      await this.assertMayEnter(projectId, row, guestIds, tx);
      const left = await this.leave(principal, { projectId, row, guestIds, isMove }, tx);
      await this.rooms.setPeople({ projectId, roomId }, guestIds, actorId, tx);
      const images = {
        before: { guestIds: idsIn(row) },
        after: { guestIds, leftRoomIds: left.roomIds },
      };
      await this.changes.record({ action: "update", projectId, roomId, ...images }, tx);
      const isEmpty = guestIds.length === 0;
      const isSettled = await this.changes.settle(principal, { projectId, row, isEmpty }, tx);
      return {
        roomIds: [roomId, ...left.roomIds],
        isUnconfirmed: isSettled || left.isUnconfirmed,
      };
    });
  }

  private async assertMayEnter(
    projectId: string,
    row: RoomRow,
    guestIds: readonly string[],
    tx: Tx,
  ): Promise<void> {
    if (guestIds.length === 0) return;
    if (row.keptFor !== null) {
      throw errors.conflict("This room is kept back. Give it free first.");
    }
    const guests = await this.rooms.guests(projectId, guestIds, tx);
    if (guests.length !== guestIds.length) throw errors.notFound(GONE);
    assertBeds(guests, { sleeps: row.category.maxOccupancy, extraBeds: row.extraBeds });
  }

  /** Takes them out of the rooms they have on the same nights, or refuses (409) when nobody said that they move. */
  private async leave(
    principal: Principal,
    change: { projectId: string; row: RoomRow; guestIds: readonly string[]; isMove: boolean },
    tx: Tx,
  ): Promise<{ roomIds: string[]; isUnconfirmed: boolean }> {
    const { projectId, row, guestIds, isMove } = change;
    const stay = roomAsSent(row);
    const theirs = await this.rooms.roomsOf(projectId, guestIds, row.id, tx);
    const meeting = theirs.filter((other) => nightsMeet(stay, roomAsSent(other)));
    if (meeting.length > 0 && !isMove) throw errors.conflict(hasRoomText(meeting, guestIds));
    let isUnconfirmed = false;
    for (const other of meeting) {
      await this.changes.open(projectId, other.id, tx);
      const staying = idsIn(other).filter((id) => !guestIds.includes(id));
      const at = { projectId, roomId: other.id };
      await this.rooms.setPeople(at, staying, staffId(principal), tx);
      const images = {
        before: { guestIds: idsIn(other) },
        after: { guestIds: staying, movedToRoomId: row.id },
      };
      await this.changes.record({ action: "update", ...at, ...images }, tx);
      const isEmpty = staying.length === 0;
      const isSettled = await this.changes.settle(
        principal,
        { projectId, row: other, isEmpty },
        tx,
      );
      isUnconfirmed ||= isSettled;
    }
    return { roomIds: meeting.map(({ id }) => id), isUnconfirmed };
  }
}

/** "Meera Sharma has room 211 on one of these nights." */
function hasRoomText(rooms: readonly RoomRow[], guestIds: readonly string[]): string {
  const [room] = rooms;
  const guest = room?.occupants.map((each) => each.guest).find(({ id }) => guestIds.includes(id));
  const which = room?.roomNumber ? `room ${room.roomNumber}` : "another room";
  return `${guest ? fullName(guest) : "Somebody"} has ${which} on one of these nights`;
}
