import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_ARTISTS,
  slotFault,
  type ArtistCreateRequest,
  type ArtistMoveRequest,
  type ArtistStatus,
  type ArtistUpdateRequest,
  type WeddingProduction,
} from "@ampm/core";
import { canTransition } from "@ampm/policy";

import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { whenItHappened } from "../../common/when-it-happened.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ChosenVendors } from "../vendors/options/chosen-vendors.service.js";
import { ArtistsRepository, type ArtistData, type ArtistRow } from "./artists.repository.js";
import { ARTIST } from "./production-keys.js";
import { Production } from "./production.service.js";

/** One act of one wedding. */
export interface ArtistAt {
  readonly projectId: string;
  readonly artistId: string;
}

type Terms = Required<ArtistUpdateRequest>;

const CHANGED = "Somebody changed this meanwhile. Look at it again";
const SAY_WHO = "Say who performs first";
/** An act still looked for, or called off, may have nobody yet. */
const NEEDS_NOBODY: readonly ArtistStatus[] = ["enquiry", "cancelled"];

const termsOf = (row: ArtistRow): Terms => ({
  performance: row.performance,
  artistName: row.artistName,
  vendorOptionId: row.vendorAssignmentId,
  startsAt: row.startsAt?.toISOString() ?? null,
  endsAt: row.endsAt?.toISOString() ?? null,
  hospitality: row.hospitality,
  travel: row.travel,
});

const toStored = ({ vendorOptionId, startsAt, endsAt, ...rest }: Terms): ArtistData => ({
  ...rest,
  vendorAssignmentId: vendorOptionId,
  startsAt: startsAt === null ? null : new Date(startsAt),
  endsAt: endsAt === null ? null : new Date(endsAt),
});

function assertTerms(terms: Terms, status: ArtistStatus): void {
  const fault = slotFault(terms.startsAt, terms.endsAt);
  if (fault) throw errors.validation([{ path: "endsAt", message: fault }]);
  if (terms.artistName !== null || terms.vendorOptionId !== null) return;
  if (!NEEDS_NOBODY.includes(status)) {
    throw errors.validation([{ path: "artistName", message: SAY_WHO }]);
  }
}

/** The acts of a wedding (TW-64): added, changed, moved from held to booked to done, and taken away. */
@Injectable()
export class Artists {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly artists: ArtistsRepository,
    private readonly production: Production,
    private readonly functions: StandingFunctions,
    private readonly vendors: ChosenVendors,
    private readonly audit: AuditService,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    { functionId, ...terms }: ArtistCreateRequest,
  ): Promise<WeddingProduction> {
    await this.records.requireOpen(principal, access, projectId);
    assertTerms(terms, "enquiry");
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      await this.functions.requireOne(projectId, functionId, tx);
      await this.vendors.assertOne(projectId, terms.vendorOptionId, tx);
      if ((await this.artists.count(functionId, tx)) >= MAX_ARTISTS) {
        throw errors.conflict(`A function has ${MAX_ARTISTS} acts at most`);
      }
      const at = { projectId, functionId };
      const id = await this.artists.add(at, toStored(terms), staffId(principal), tx);
      const event = { action: "create", entityType: ARTIST, entityId: id } as const;
      await this.audit.record({ ...event, projectId, after: { functionId, ...terms } }, tx);
    });
    return this.production.read(principal, projectId);
  }

  async change(
    principal: Principal,
    access: Access,
    at: ArtistAt,
    request: ArtistUpdateRequest,
  ): Promise<WeddingProduction> {
    await this.records.requireOpen(principal, access, at.projectId);
    await this.write(at, async (row, tx) => {
      const { before, after } = changesOf(termsOf(row), request);
      if (!isChanged({ before, after })) return;
      const next = { ...termsOf(row), ...after };
      assertTerms(next, row.status);
      await this.vendors.assertOne(at.projectId, after.vendorOptionId, tx);
      await this.artists.update(row.id, toStored(next), staffId(principal), tx);
      const event = { action: "update", entityType: ARTIST, entityId: row.id } as const;
      await this.audit.record({ ...event, projectId: at.projectId, before, after }, tx);
    });
    return this.production.read(principal, at.projectId);
  }

  async move(
    principal: Principal,
    access: Access,
    at: ArtistAt,
    { status, version, happenedAt }: ArtistMoveRequest,
  ): Promise<WeddingProduction> {
    const { projectId } = at;
    await this.records.requireOpen(principal, access, projectId);
    await this.write(at, async (row, tx) => {
      // Sent twice, or by two people at once: it stands as both of them have it.
      if (row.status === status) return;
      if (row.version !== version) throw errors.conflict(CHANGED);
      const holder = toPolicyPrincipal(principal);
      if (!canTransition(holder, ARTIST, row.status, status, { projectId })) {
        throw errors.forbidden("This isn't yours to change");
      }
      const hasSomebody = row.artistName !== null || row.vendorAssignmentId !== null;
      if (!hasSomebody && !NEEDS_NOBODY.includes(status)) throw errors.conflict(SAY_WHO);
      await this.artists.update(row.id, { status }, staffId(principal), tx);
      const when = whenItHappened(happenedAt, new Date()).toISOString();
      const event = { action: "update", entityType: ARTIST, entityId: row.id } as const;
      const images = { before: { status: row.status }, after: { status, happenedAt: when } };
      await this.audit.record({ ...event, projectId, ...images }, tx);
    });
    return this.production.read(principal, projectId);
  }

  /** Takes away one that was written down by mistake; one that will not come is called off. */
  async remove(principal: Principal, access: Access, at: ArtistAt): Promise<WeddingProduction> {
    await this.records.requireOpen(principal, access, at.projectId);
    await this.write(at, async (row, tx) => {
      await this.artists.update(row.id, { deletedAt: new Date() }, staffId(principal), tx);
      const event = { action: "delete", entityType: ARTIST, entityId: row.id } as const;
      const before = { ...termsOf(row), status: row.status };
      await this.audit.record({ ...event, projectId: at.projectId, before }, tx);
    });
    return this.production.read(principal, at.projectId);
  }

  private async write(
    { projectId, artistId }: ArtistAt,
    change: (row: ArtistRow, tx: Prisma.TransactionClient) => Promise<void>,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.artists.find(projectId, artistId, tx);
      if (!row) throw errors.notFound();
      await change(row, tx);
    });
  }
}
