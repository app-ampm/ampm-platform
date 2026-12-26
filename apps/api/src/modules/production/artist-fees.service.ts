import { Injectable } from "@nestjs/common";
import { errors, type ArtistFeeRequest, type ArtistFees } from "@ampm/core";

import { moneyToDecimalString, toInternalMoney } from "../../common/money.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ArtistsRepository, type ArtistFeeRow } from "./artists.repository.js";
import type { ArtistAt } from "./artists.service.js";
import { ARTIST } from "./production-keys.js";

const feeOf = ({ feeInternal }: ArtistFeeRow) => feeInternal && toInternalMoney(feeInternal);

/**
 * What an act is paid (RESTRICTED-FINANCE, A-4, D-405), with routes and permissions of its own, as the hotel's room rates
 * have: the acts themselves never carry it to somebody who may not read it.
 */
@Injectable()
export class ArtistFeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly artists: ArtistsRepository,
    private readonly audit: AuditService,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<ArtistFees> {
    await this.records.require(principal, access, projectId);
    return this.read(projectId);
  }

  async set(
    principal: Principal,
    access: Access,
    { projectId, artistId }: ArtistAt,
    { fee }: ArtistFeeRequest,
  ): Promise<ArtistFees> {
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.artists.fee(projectId, artistId, tx);
      if (!row) throw errors.notFound();
      const feeInternal = fee && moneyToDecimalString(fee);
      await this.artists.update(artistId, { feeInternal }, staffId(principal), tx);
      const event = { action: "update", entityType: ARTIST, entityId: artistId } as const;
      const images = { before: { fee: feeOf(row) }, after: { fee } };
      await this.audit.record({ ...event, projectId, ...images }, tx);
    });
    return this.read(projectId);
  }

  private async read(projectId: string): Promise<ArtistFees> {
    const rows = await this.artists.fees(projectId);
    return {
      items: rows.flatMap((row) => {
        const fee = feeOf(row);
        return fee ? [{ artistId: row.id, fee }] : [];
      }),
    };
  }
}
