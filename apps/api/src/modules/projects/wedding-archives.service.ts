import { Injectable } from "@nestjs/common";
import { indiaDay, type PastWeddings } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { PrincipalService } from "../../policy/principal.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { weddingAccess } from "../../policy/wedding-state.js";
import { WeddingArchivesRepository, type WeddingReading } from "./wedding-archives.repository.js";
import { WeddingFamilyRepository } from "./wedding-family.repository.js";

/**
 * Puts a closed wedding away, and gives it back to its family (Q23, D-429). Nothing is deleted: the family's places come off
 * the wedding and are marked, so that the same people come back and nobody who was taken off before. Whoever calls holds
 * the wedding, has asked who may, and writes the audit.
 */
@Injectable()
export class WeddingArchives {
  constructor(
    private readonly weddings: WeddingArchivesRepository,
    private readonly family: WeddingFamilyRepository,
    private readonly principals: PrincipalService,
  ) {}

  /** Answers those of the family it took off the wedding, for `follow`. */
  async archive(
    projectId: string,
    at: Date,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string[]> {
    await this.weddings.archive(projectId, at, actorId, tx);
    return this.family.leaveWithIt(projectId, at, actorId, tx);
  }

  /** Lets the family read it until then, archived or not. */
  async letRead(
    projectId: string,
    until: Date,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.weddings.openUntil(projectId, until, actorId, tx);
    await this.bringBack(projectId, actorId, tx);
  }

  /** Those who left as it was archived are on it again. */
  bringBack(projectId: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    return this.family.comeBack(projectId, actorId, tx);
  }

  /** Once the change is made: what these people may open is worked out anew on their next request. */
  follow(userIds: readonly string[]): void {
    for (const userId of userIds) this.principals.invalidateEntitlements(userId);
  }

  readUntilWithin(after: Date, upTo: Date): Promise<WeddingReading[]> {
    return this.weddings.readUntilWithin(after, upTo);
  }

  readToTheEnd(now: Date): Promise<WeddingReading[]> {
    return this.weddings.readToTheEnd(now);
  }

  /** A client's own weddings that they read to the end: their names, and nothing else of them (AC-15.7). */
  async pastOf(principal: Principal, now: Date = new Date()): Promise<PastWeddings> {
    if (principal.type !== "client") return { items: [] };
    const rows = await this.weddings.closedOf(principal.userId);
    return {
      items: rows.flatMap(({ id, name, ...wedding }) => {
        const { clientAccessUntil: until } = wedding;
        if (until === null || weddingAccess(wedding, now) !== "archived") return [];
        return [{ id, name, readUntil: indiaDay(until) }];
      }),
    };
  }
}
