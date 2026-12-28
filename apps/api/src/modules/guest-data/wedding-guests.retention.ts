import { Inject, Injectable } from "@nestjs/common";
import { guestsGoOn, indiaDay } from "@ampm/core";

import { erased } from "../../common/erased.js";
import type { GuestErasure, GuestRecord } from "../../common/guest-record.js";
import {
  type Agreed,
  type DueToGo,
  KeptForATime,
  proposedThrough,
  type RetentionClock,
} from "../../common/kept-for-a-time.js";
import { PrismaService } from "../../db/prisma.service.js";
import { isoDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { GuestListFiles } from "../documents/guest-list-files.service.js";
import { GuestAudit } from "../guests/guest-audit.service.js";
import { fullName } from "../guests/guest-name.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { GUEST_RECORDS } from "./guest-records.js";

/** At most this many homes go in one transaction, so that a large wedding never holds the database for long. */
const HOMES_AT_ONCE = 25;

const HOME = {
  id: true,
  guests: {
    where: { erasedAt: null },
    select: { id: true, firstName: true, lastName: true, phone: true, whatsappNumber: true },
  },
} as const satisfies Prisma.FamilyGroupSelect;

type Home = Prisma.FamilyGroupGetPayload<{ select: typeof HOME }>;

function erasureOf(projectId: string, homes: readonly Home[], agreed: Agreed): GuestErasure {
  const people = homes.flatMap(({ id: householdId, guests }) =>
    guests.map((guest) => ({
      guestId: guest.id,
      householdId,
      name: fullName(guest),
      numbers: [guest.phone, guest.whatsappNumber].flatMap((number) => number ?? []),
    })),
  );
  return { projectId, people, emptied: homes.map(({ id }) => id), ...agreed };
}

/**
 * How long a wedding's guests are kept (AC-15.8, AC-27.3, D-395, D-429): so many months after it was closed, and never past
 * the twelve after its last day that their own page tells them, whether or not AMPM has closed it. Each goes as one who asked for it does (D-394), home by home, so the
 * numbers of the functions stay; and with them the guest lists the family sent as a file.
 */
@Injectable()
export class WeddingGuestsRetention extends KeptForATime {
  readonly kind = "guests";

  constructor(
    private readonly prisma: PrismaService,
    private readonly weddings: WeddingRecords,
    private readonly files: GuestListFiles,
    private readonly audit: GuestAudit,
    @Inject(GUEST_RECORDS) private readonly records: readonly GuestRecord[],
  ) {
    super();
  }

  async due(clock: RetentionClock, projectId?: string): Promise<DueToGo[]> {
    const homes = await this.prisma.familyGroup.findMany({
      where: {
        erasedAt: null,
        project: { isDemo: false },
        ...(projectId === undefined ? {} : { projectId }),
      },
      distinct: ["projectId"],
      orderBy: { projectId: "asc" },
      select: { projectId: true, project: { select: { dateTo: true, closedAt: true } } },
    });
    const due = homes.flatMap(({ projectId: subjectId, project }) => {
      const closedOn = project.closedAt && indiaDay(project.closedAt);
      const days = { dateTo: isoDay(project.dateTo), closedOn };
      const goesOn = guestsGoOn(days, clock.periods.guestMonths);
      return goesOn <= proposedThrough(clock) ? [{ subjectId, goesOn }] : [];
    });
    const counts = await this.prisma.guest.groupBy({
      by: ["projectId"],
      where: { projectId: { in: due.map(({ subjectId }) => subjectId) }, erasedAt: null },
      _count: { _all: true },
    });
    const countOf = new Map(counts.map((row) => [row.projectId, row._count._all]));
    return due.map((each) => ({ ...each, count: countOf.get(each.subjectId) ?? 0 }));
  }

  async erase(projectId: string, clock: RetentionClock, agreed: Agreed): Promise<number> {
    const [due] = await this.due(clock, projectId);
    if (!due) return 0;
    let erased = 0;
    for (;;) {
      const { homes, people } = await this.prisma.$transaction(
        (tx) => this.eraseSome(projectId, agreed, tx),
        { timeout: 120_000 },
      );
      erased += people;
      if (homes < HOMES_AT_ONCE) return erased;
    }
  }

  /** The next of its homes; the files that list them go with the last. */
  private async eraseSome(projectId: string, agreed: Agreed, tx: Prisma.TransactionClient) {
    await this.weddings.lock(projectId, tx);
    const homes = await tx.familyGroup.findMany({
      where: { projectId, erasedAt: null },
      orderBy: { id: "asc" },
      take: HOMES_AT_ONCE,
      select: HOME,
    });
    for (const { id: entityId, guests } of homes) {
      const event = { action: "delete", entityType: "family_group", entityId, projectId } as const;
      const after = { ...erased(agreed.at), reason: "retention", guests: guests.length };
      await this.audit.record({ ...event, after }, tx);
    }
    const erasure = erasureOf(projectId, homes, agreed);
    for (const record of this.records) await record.erase(erasure, tx);
    if (homes.length < HOMES_AT_ONCE) await this.files.erase({ projectId }, agreed, tx);
    return { homes: homes.length, people: erasure.people.length };
  }
}
