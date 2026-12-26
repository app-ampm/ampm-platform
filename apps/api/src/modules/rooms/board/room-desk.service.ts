import { Injectable } from "@nestjs/common";
import {
  errors,
  formatDay,
  indiaDay,
  isDeskOpen,
  type RoomDeskRequest,
  type RoomOnBoard,
} from "@ampm/core";
import { canTransition, hasTransition } from "@ampm/policy";

import { ChangedMeanwhile } from "../../../common/as-seen.js";
import type { Access } from "../../../common/request-context.js";
import { toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { ROOM } from "../room-keys.js";
import { RoomChanges } from "./room-changes.service.js";
import { RoomingRepository, type RoomRow } from "./rooming.repository.js";
import type { RoomAt } from "./rooming.service.js";
import { roomAsSent } from "./rooming.view.js";

type Desk = Pick<RoomRow, "status" | "checkedInAt" | "checkedOutAt" | "roomNumber">;

/**
 * A room at the hotel's desk (TW-55, TW-56, D-423): its guests were given the key, or gave it back, and either was
 * pressed by mistake. Only the hospitality team and the Super Admin say so (permission-matrix §7).
 */
@Injectable()
export class RoomDesk {
  constructor(
    private readonly rooms: RoomingRepository,
    private readonly changes: RoomChanges,
  ) {}

  move(
    principal: Principal,
    access: Access,
    { projectId, roomId }: RoomAt,
    request: RoomDeskRequest,
  ): Promise<RoomOnBoard[]> {
    const caller = toPolicyPrincipal(principal);
    const now = new Date();
    return this.changes.write(principal, access, projectId, async (tx, actorId) => {
      const [row] = await this.rooms.some(projectId, [roomId], null, tx);
      if (!row || row.status === "cancelled") throw errors.notFound();
      const { status, seen, number } = request;
      if (!canTransition(caller, ROOM, seen, status, { projectId })) {
        throw hasTransition(ROOM, seen, status)
          ? errors.forbidden()
          : errors.conflict(NO_SUCH_MOVE);
      }
      if (row.status !== seen) throw new ChangedMeanwhile(row.status);
      const isArrival = seen === "confirmed";
      if (isArrival) assertMayCome(row, now);
      const roomNumber = (isArrival ? number : undefined) ?? row.roomNumber;
      if (roomNumber !== row.roomNumber) {
        const room = { ...roomAsSent(row), hotelId: row.hotelId, number: roomNumber };
        await this.changes.assertFree(projectId, { roomId, path: "number" }, room, tx);
      }
      const desk = { ...timesAt(request, row, now), status, roomNumber };
      await this.rooms.atDesk(roomId, desk, actorId, tx);
      const images = { before: asRecorded(row), after: asRecorded(desk) };
      await this.changes.record({ action: "update", projectId, roomId, ...images }, tx);
      return { roomIds: [roomId], isUnconfirmed: false };
    });
  }
}

const NO_SUCH_MOVE = "A room is checked in once it is confirmed, and checked out after that";

/** Refuses (409) a check-in of nobody, or on a day that is none of theirs. */
function assertMayCome(row: RoomRow, now: Date): void {
  if (row.occupants.length === 0) throw errors.conflict("Nobody is in this room yet");
  const stay = roomAsSent(row);
  const today = indiaDay(now);
  if (isDeskOpen(stay, today)) return;
  throw errors.conflict(
    today < stay.checkIn
      ? `This room is theirs from ${formatDay(stay.checkIn)}`
      : "Their nights in this room are over",
  );
}

/** Since when they are there, and when they left, once this was pressed. */
function timesAt(
  { status, seen }: Pick<RoomDeskRequest, "status" | "seen">,
  row: RoomRow,
  now: Date,
): Pick<Desk, "checkedInAt" | "checkedOutAt"> {
  if (status === "confirmed") return { checkedInAt: null, checkedOutAt: null };
  if (status === "checked_out") return { checkedInAt: row.checkedInAt, checkedOutAt: now };
  return { checkedInAt: seen === "confirmed" ? now : row.checkedInAt, checkedOutAt: null };
}

const asRecorded = ({ status, roomNumber }: Desk) => ({ status, number: roomNumber });
