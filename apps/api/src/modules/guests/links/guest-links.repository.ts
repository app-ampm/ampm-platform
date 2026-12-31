import { Injectable } from "@nestjs/common";
import type { GuestLinkSide } from "@ampm/core";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const LINK = {
  id: true,
  linkScope: true,
  side: true,
  tokenHash: true,
  lastDay: true,
  accessCount: true,
  lastAccessedAt: true,
  revokedAt: true,
  createdAt: true,
  household: { select: { id: true, name: true } },
} as const satisfies Prisma.RsvpTokenSelect;

export type GuestLinkRow = Prisma.RsvpTokenGetPayload<{ select: typeof LINK }>;

/** Whom a link is for: one household, one side, or everybody. */
export type LinkTarget =
  | { readonly linkScope: "household"; readonly familyGroupId: string }
  | { readonly linkScope: "side"; readonly side: GuestLinkSide }
  | { readonly linkScope: "wedding" };

export interface NewLink {
  readonly id: string;
  readonly projectId: string;
  readonly target: LinkTarget;
  readonly tokenHash: string;
  readonly lastDay: Date | null;
}

/** A household's own link, and the days it opens. */
export type HouseholdLink = Pick<GuestLinkRow, "id" | "tokenHash" | "lastDay" | "revokedAt">;

/** Queries on `rsvp_tokens` for the team. The caller has shown that it reaches the wedding they belong to. */
@Injectable()
export class GuestLinksRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** One page, the newest first: the ids are made in the order of time. */
  async list(
    projectId: string,
    which: Prisma.RsvpTokenWhereInput,
    { cursor, limit }: { readonly cursor?: string | undefined; readonly limit: number },
  ): Promise<{ readonly rows: GuestLinkRow[]; readonly nextCursor: string | null }> {
    const after = cursor === undefined ? {} : { id: { lt: cursor } };
    const found = await this.prisma.rsvpToken.findMany({
      where: { AND: [{ projectId, deletedAt: null }, which, after] },
      orderBy: { id: "desc" },
      take: limit + 1,
      select: LINK,
    });
    const rows = found.slice(0, limit);
    return { rows, nextCursor: found.length > limit ? (rows.at(-1)?.id ?? null) : null };
  }

  find(projectId: string, id: string, tx: Tx = this.prisma): Promise<GuestLinkRow | null> {
    return tx.rsvpToken.findFirst({ where: { id, projectId, deletedAt: null }, select: LINK });
  }

  /** The one that is not stopped for this household, side or wedding; there is never a second. */
  async standing(projectId: string, target: LinkTarget, tx: Tx): Promise<string | null> {
    const row = await tx.rsvpToken.findFirst({
      where: { projectId, ...target, revokedAt: null, deletedAt: null },
      select: { id: true },
    });
    return row?.id ?? null;
  }

  /** The one that is not stopped for each of these households that has one, by the household. */
  async ofHouseholds(
    projectId: string,
    householdIds: readonly string[],
    tx: Tx = this.prisma,
  ): Promise<ReadonlyMap<string, HouseholdLink>> {
    const rows = await tx.rsvpToken.findMany({
      where: {
        projectId,
        familyGroupId: { in: [...householdIds] },
        revokedAt: null,
        deletedAt: null,
      },
      select: { id: true, familyGroupId: true, tokenHash: true, lastDay: true, revokedAt: true },
    });
    return new Map(
      rows.flatMap(({ familyGroupId, ...link }) => (familyGroupId ? [[familyGroupId, link]] : [])),
    );
  }

  async create(
    { target, ...link }: NewLink,
    actorId: string | null,
    tx: Tx,
  ): Promise<GuestLinkRow> {
    return tx.rsvpToken.create({ data: { ...link, ...target, createdBy: actorId }, select: LINK });
  }

  async setLastDay(id: string, lastDay: Date | null, actorId: string | null, tx: Tx) {
    const data = { lastDay, updatedBy: actorId };
    return tx.rsvpToken.update({ where: { id }, data, select: LINK });
  }

  async stop(id: string, actorId: string | null, tx: Tx): Promise<GuestLinkRow> {
    const data = { revokedAt: new Date(), revokedBy: actorId, updatedBy: actorId };
    return tx.rsvpToken.update({ where: { id }, data, select: LINK });
  }
}
