import { Injectable } from "@nestjs/common";

import {
  type Agreed,
  type DueToGo,
  KeptForATime,
  proposedThrough,
  type RetentionClock,
} from "../../common/kept-for-a-time.js";
import { PrismaService } from "../../db/prisma.service.js";
import { isoDay, storedDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { type GuestNights, keptUntil } from "./guest-check-in.js";
import { IdentityCheckIns } from "./identity-check-ins.service.js";
import { IdentityErasure } from "./identity-erasure.service.js";

/** One that AMPM still has, with the day it is to be gone. */
interface KeptDocument {
  readonly id: string;
  readonly projectId: string;
  readonly goesOn: string;
  /** Its stored day; null for one whose file never came, which has none. */
  readonly storedAs: string | null;
  readonly hasFile: boolean;
}

/** At most this many go in one transaction: each takes a file off the disk with it. */
const AT_ONCE = 25;

/**
 * How long identity documents are kept (AC-27.3, D-395): so many days after the guest left their last room, or after the
 * wedding for one with no room, whatever became of their name on the list. Those another took the place of go on the same
 * day, and what was said of one whose file never came goes too.
 */
@Injectable()
export class IdentityRetention extends KeptForATime {
  readonly kind = "identity_documents";

  constructor(
    private readonly prisma: PrismaService,
    private readonly checkIns: IdentityCheckIns,
    private readonly weddings: WeddingRecords,
    private readonly erasure: IdentityErasure,
  ) {
    super();
  }

  /** A guest who moves out later, or a wedding that moves, moves the day its page shows. */
  override async freshen(clock: RetentionClock): Promise<void> {
    const moved = (await this.kept(clock)).filter(
      ({ hasFile, storedAs, goesOn }) => hasFile && storedAs !== goesOn,
    );
    for (const { id, goesOn } of moved) {
      const data = { retentionUntil: storedDay(goesOn) };
      await this.prisma.identityDocument.updateMany({ where: { id, erasedAt: null }, data });
    }
  }

  async due(clock: RetentionClock, projectId?: string): Promise<DueToGo[]> {
    const rows = await this.dueNow(clock, projectId);
    return [...new Set(rows.map((row) => row.projectId))].map((subjectId) => {
      const days = rows.filter((row) => row.projectId === subjectId).map(({ goesOn }) => goesOn);
      return { subjectId, goesOn: days.toSorted()[0] ?? clock.today, count: days.length };
    });
  }

  async erase(projectId: string, clock: RetentionClock, agreed: Agreed): Promise<number> {
    const due = await this.dueNow(clock, projectId);
    let erased = 0;
    for (let from = 0; from < due.length; from += AT_ONCE) {
      const id = { in: due.slice(from, from + AT_ONCE).map((row) => row.id) };
      erased += await this.prisma.$transaction(
        async (tx) => {
          await this.weddings.lock(projectId, tx);
          return this.erasure.erase({ projectId, id }, agreed, tx);
        },
        { timeout: 60_000 },
      );
    }
    return erased;
  }

  private async dueNow(clock: RetentionClock, projectId?: string): Promise<KeptDocument[]> {
    const through = proposedThrough(clock, clock.periods.identityDays);
    return (await this.kept(clock, projectId)).filter(({ goesOn }) => goesOn <= through);
  }

  private async kept(
    { periods: { identityDays } }: RetentionClock,
    projectId?: string,
  ): Promise<KeptDocument[]> {
    const rows = await this.prisma.identityDocument.findMany({
      where: { erasedAt: null, ...(projectId === undefined ? {} : { projectId }) },
      orderBy: { id: "asc" },
      select: STORED,
    });
    const weddings = [...new Set(rows.map((row) => row.projectId))];
    const kept = await Promise.all(
      weddings.map(async (wedding) => {
        const theirs = rows.filter((row) => row.projectId === wedding);
        const nights = await this.checkIns.nights(wedding, [
          ...new Set(theirs.map(({ guestId }) => guestId)),
        ]);
        return theirs.map((row) => toKept(row, nights, identityDays));
      }),
    );
    return kept.flat();
  }
}

const STORED = {
  id: true,
  projectId: true,
  guestId: true,
  receivedAt: true,
  retentionUntil: true,
  project: { select: { dateTo: true } },
} as const satisfies Prisma.IdentityDocumentSelect;

type StoredDocument = Prisma.IdentityDocumentGetPayload<{ select: typeof STORED }>;

function toKept(
  { id, projectId, guestId, receivedAt, retentionUntil, project }: StoredDocument,
  nights: readonly GuestNights[],
  days: number,
): KeptDocument {
  const theirs = nights.filter((night) => night.guestId === guestId);
  return {
    id,
    projectId,
    goesOn: keptUntil(theirs, isoDay(project.dateTo), days),
    storedAs: retentionUntil && isoDay(retentionUntil),
    hasFile: receivedAt !== null,
  };
}
