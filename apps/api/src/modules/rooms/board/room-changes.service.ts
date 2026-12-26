import { Injectable } from "@nestjs/common";
import {
  bedsIn,
  bedsNeeded,
  errors,
  type RoomAllocationStatus,
  type RoomOnBoard,
} from "@ampm/core";
import { canTransition } from "@ampm/policy";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { answersInReach } from "../../guests/guest-reach.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import type { Access } from "../../../common/request-context.js";
import { ROOM } from "../room-keys.js";
import { RoomingNotices } from "./rooming-notices.js";
import { RoomingRepository, type RoomRow } from "./rooming.repository.js";
import { isSameRoom, stayOf, toRoomOnBoard, type NumberedRoom } from "./rooming.view.js";

type Tx = Prisma.TransactionClient;

/** Those whose people have not come yet: once they have, the hotel's desk says what becomes of it (`RoomDesk`). */
const OPEN: readonly RoomAllocationStatus[] = ["requested", "proposed", "confirmed"];
const HAVE_COME = "Its guests have come already";

/** What a change of the board did, for its answer and for whoever hears of it. */
export interface BoardWrite {
  readonly roomIds: readonly string[];
  /** Whether somebody who may not confirm rooms changed one that was, so that the hospitality team hears of it. */
  readonly isUnconfirmed: boolean;
}

/** What every change of the rooming board has in common: who may, that it holds the wedding, and what it answers. */
@Injectable()
export class RoomChanges {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly rooms: RoomingRepository,
    private readonly notices: RoomingNotices,
    private readonly audit: AuditService,
  ) {}

  /** Runs one in the transaction that holds the wedding, and answers with the rooms it touched as they then stand. */
  async write(
    principal: Principal,
    access: Access,
    projectId: string,
    change: (tx: Tx, actorId: string) => Promise<BoardWrite>,
  ): Promise<RoomOnBoard[]> {
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    const { roomIds, isUnconfirmed } = await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      return change(tx, actorId);
    });
    if (isUnconfirmed) await this.notices.changed(projectId, actorId);
    const answers = answersInReach(principal);
    const rows = await this.rooms.some(projectId, roomIds, answers);
    return rows.map((row) => toRoomOnBoard(row, answers !== null));
  }

  /** A room that may still be changed; refuses (404) one that is not there, and (409) one somebody has come to. */
  async open(projectId: string, roomId: string, tx: Tx): Promise<RoomRow> {
    const [row] = await this.rooms.some(projectId, [roomId], null, tx);
    if (!row || row.status === "cancelled") throw errors.notFound();
    assertStillOpen(row);
    return row;
  }

  /** Refuses (400) a number that another room of the hotel has on one of these nights. */
  async assertFree(
    projectId: string,
    { roomId, path }: { readonly roomId: string; readonly path: string },
    room: NumberedRoom,
    tx: Tx,
  ): Promise<void> {
    const places = await this.rooms.places(projectId, tx);
    const others = places.filter(({ id }) => id !== roomId);
    assertNewNumber(
      room,
      others.map((place) => ({ ...place, ...stayOf(place) })),
      path,
    );
  }

  /**
   * Puts a confirmed room back to be confirmed again, when whoever changed it may not confirm it or nobody is left in
   * it. Answers whether the hospitality team has to hear of it.
   */
  async settle(
    principal: Principal,
    { projectId, row, isEmpty }: { projectId: string; row: RoomRow; isEmpty: boolean },
    tx: Tx,
  ): Promise<boolean> {
    if (row.status !== "confirmed") return false;
    const caller = toPolicyPrincipal(principal);
    const mayConfirm = canTransition(caller, ROOM, "proposed", "confirmed", { projectId });
    if (mayConfirm && !isEmpty) return false;
    await this.rooms.setStatus([row.id], "proposed", staffId(principal), tx);
    return !mayConfirm;
  }

  /** The history of a room names its fields and who is in it by id: never a guest's name or what somebody wrote. */
  record(
    event: {
      readonly action: "create" | "update";
      readonly projectId: string;
      readonly roomId: string;
      readonly before?: object;
      readonly after: object;
    },
    tx: Tx,
  ): Promise<void> {
    const { roomId: entityId, ...rest } = event;
    return this.audit.record({ entityType: ROOM, entityId, ...rest }, tx);
  }
}

/** Refuses (409) to have the board move a room that somebody has come to. */
export function assertStillOpen({ status }: Pick<RoomRow, "status">): void {
  if (status !== "cancelled" && !OPEN.includes(status)) throw errors.conflict(HAVE_COME);
}

/** Refuses (400) a number that one of these rooms of the hotel has on one of these nights. */
export function assertNewNumber(
  room: NumberedRoom,
  others: readonly NumberedRoom[],
  path: string,
): void {
  if (!others.some((other) => isSameRoom(room, other))) return;
  const message = `Room ${room.number} is on the board for these nights already`;
  throw errors.validation([{ path, message }]);
}

/** Refuses (409) more people than a room has beds for. */
export function assertBeds(
  people: Parameters<typeof bedsNeeded>[0],
  room: Parameters<typeof bedsIn>[0],
): void {
  const beds = bedsIn(room);
  const needed = bedsNeeded(people);
  if (beds === null || needed <= beds) return;
  throw errors.conflict(
    `${needed} people need a bed and the room has ${beds}. Add an extra bed, or put some of them in another room.`,
  );
}
