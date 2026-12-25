import { Injectable } from "@nestjs/common";
import { errors, type RoomRateRequest, type RoomRates } from "@ampm/core";

import { moneyToDecimalString, toInternalMoney } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { RoomBlocksRepository, type RoomRateRow } from "./room-blocks.repository.js";
import type { RoomBlockAt } from "./room-blocks.service.js";

const ourRate = ({ internalRateAmount }: RoomRateRow) =>
  internalRateAmount && toInternalMoney(internalRateAmount);

/**
 * What AMPM pays a hotel for a room a night (RESTRICTED-FINANCE, A-4, D-382). It has routes and permissions of its own,
 * so the rooms themselves never carry it to somebody who may not read it.
 */
@Injectable()
export class RoomRatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly blocks: RoomBlocksRepository,
    private readonly audit: AuditService,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<RoomRates> {
    await this.records.require(principal, access, projectId);
    return this.read(projectId);
  }

  async set(
    principal: Principal,
    access: Access,
    { projectId, blockId }: RoomBlockAt,
    request: RoomRateRequest,
  ): Promise<RoomRates> {
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.blocks.rate(projectId, blockId, tx);
      if (!row) throw errors.notFound();
      const amount = request.ourRate && moneyToDecimalString(request.ourRate);
      await this.blocks.setRate(blockId, amount, staffId(principal), tx);
      const event = { action: "update", entityType: "room_block", entityId: blockId } as const;
      const change = { before: { ourRate: ourRate(row) }, after: request };
      await this.audit.record({ ...event, projectId, ...change }, tx);
    });
    return this.read(projectId);
  }

  private async read(projectId: string): Promise<RoomRates> {
    const rows = await this.blocks.rates(projectId);
    return {
      items: rows.flatMap((row) => {
        const rate = ourRate(row);
        return rate ? [{ blockId: row.id, ourRate: rate }] : [];
      }),
    };
  }
}
