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
import { toRoomOnBoard } from "./rooming.view.js";

type Tx = Prisma.TransactionClient;

/** Those whose people have not come yet; the others are the wedding's own days (phase 4). */
const OPEN: readonly RoomAllocationStatus[] = ["requested", "proposed", "confirmed"];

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
    if (!OPEN.includes(row.status)) throw errors.conflict("Its guests have come already");
    return row;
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
