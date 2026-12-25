import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_ROOM_BLOCKS,
  roomBlockFaults,
  type RoomBlockCreateRequest,
  type RoomBlockUpdateRequest,
  type WeddingRoomBlocks,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { ConfigService } from "../admin/config/config.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { RoomCover } from "./board/room-cover.service.js";
import { stillOnBoardText } from "./board/rooming.view.js";
import { RoomBlocksRepository } from "./room-blocks.repository.js";
import { RoomKinds } from "./room-kinds.service.js";
import { asSent, toRoomBlock, toStored, type RoomBlockSent } from "./room-blocks.view.js";

/** Which rooms of which wedding. */
export interface RoomBlockAt {
  readonly projectId: string;
  readonly blockId: string;
}

const ENTITY = "room_block";

function assertSound(sent: RoomBlockSent): void {
  const faults = roomBlockFaults(sent);
  if (faults.length > 0) throw errors.validation(faults);
}

/**
 * The rooms a wedding's hotels hold for it (TW-55, Q19, D-382): how many of a kind, for which nights, how far the hotel
 * has gone with them, and by when AMPM gives back what it will not fill. Every write answers with the whole list, since
 * what matters is how many there are on a night. Rooms that people sleep in are not given back (D-383).
 */
@Injectable()
export class RoomBlocks {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly kinds: RoomKinds,
    private readonly blocks: RoomBlocksRepository,
    private readonly cover: RoomCover,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingRoomBlocks> {
    await this.records.require(principal, access, projectId);
    return this.read(projectId);
  }

  async create(
    principal: Principal,
    access: Access,
    projectId: string,
    request: RoomBlockCreateRequest,
  ): Promise<WeddingRoomBlocks> {
    await this.records.requireOpen(principal, access, projectId);
    const sent = { ...request, roomsGivenBack: 0 };
    assertSound(sent);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      if ((await this.blocks.count(projectId, tx)) >= MAX_ROOM_BLOCKS) {
        throw errors.conflict(`A wedding keeps ${MAX_ROOM_BLOCKS} of these at most`);
      }
      const hotelId = await this.kinds.hotelOf(projectId, sent.categoryId, tx);
      const id = await this.blocks.create(
        projectId,
        toStored(sent, hotelId),
        staffId(principal),
        tx,
      );
      const event = { action: "create", entityType: ENTITY, entityId: id } as const;
      await this.audit.record({ ...event, projectId, after: sent }, tx);
    });
    return this.read(projectId);
  }

  async update(
    principal: Principal,
    access: Access,
    { projectId, blockId }: RoomBlockAt,
    request: RoomBlockUpdateRequest,
  ): Promise<WeddingRoomBlocks> {
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.blocks.find(projectId, blockId, tx);
      if (!row) throw errors.notFound();
      const before = asSent(row);
      const after: RoomBlockSent = { ...before, ...request };
      assertSound(after);
      const isMoved = after.categoryId !== before.categoryId;
      const hotelId = isMoved
        ? await this.kinds.hotelOf(projectId, after.categoryId, tx)
        : row.hotelId;
      const by = {
        actorId: staffId(principal),
        isAskedAgain: after.releaseBy !== before.releaseBy,
      };
      await this.blocks.update(blockId, toStored(after, hotelId), by, tx);
      const touched = [before.categoryId, after.categoryId];
      await this.cover.assert(projectId, touched, stillOnBoardText, tx);
      const event = { action: "update", entityType: ENTITY, entityId: blockId } as const;
      await this.audit.record({ ...event, projectId, before, after }, tx);
    });
    return this.read(projectId);
  }

  private async read(projectId: string): Promise<WeddingRoomBlocks> {
    const [hotels, rows, { remindDaysBefore }] = await Promise.all([
      this.kinds.at(projectId),
      this.blocks.list(projectId),
      this.config.get("rooms.release"),
    ]);
    const clock = { now: new Date(), remindDaysBefore };
    return { hotels, blocks: rows.map((row) => toRoomBlock(row, clock)) };
  }
}
