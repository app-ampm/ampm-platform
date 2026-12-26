import { Injectable } from "@nestjs/common";
import {
  addDays,
  endOfReading,
  errors,
  formatDay,
  indiaDay,
  type ArchivingReason,
  type WeddingArchiving,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { weddingAccess, type WeddingState } from "../../policy/wedding-state.js";
import { ConfigService } from "../admin/config/config.service.js";
import { WeddingArchives } from "../projects/wedding-archives.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { toWeddingArchiving } from "./archiving.view.js";
import { ArchivingsRepository, type ArchivingRow } from "./archivings.repository.js";
import { ClosingNotices } from "./closing-notices.js";

/** A closed wedding as it stands while somebody changes what becomes of it. */
interface Held {
  readonly wedding: WeddingState;
  readonly row: ArchivingRow | null;
  readonly actorId: string;
  readonly now: Date;
  readonly tx: Prisma.TransactionClient;
}

/** What the audit says of a change; `T` is what whoever is told of it depends on. */
interface Said<T> {
  readonly action?: "approve";
  readonly after: Record<string, unknown>;
  readonly result: T;
}

/** Nothing is asked of a wedding its family still reads, nor of one that is put away. */
function assertReadToTheEnd({ wedding, now }: Held): void {
  if (wedding.archivedAt !== null) throw errors.conflict("This wedding is archived already");
  const { clientAccessUntil: until } = wedding;
  if (until !== null && weddingAccess(wedding, now) === "closed_in_window") {
    throw errors.conflict(
      `The family still reads this wedding, until ${formatDay(indiaDay(until))}`,
    );
  }
}

/**
 * What becomes of a closed wedding once its family has read it to the end (TW-45, Q23, R19, D-429): whoever runs it asks to
 * archive it, a Super Admin does or says not yet, and can let the family read it again. Nothing of it is deleted.
 */
@Injectable()
export class WeddingArchivings {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly archives: WeddingArchives,
    private readonly archivings: ArchivingsRepository,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
    private readonly notices: ClosingNotices,
  ) {}

  async read(principal: Principal, access: Access, projectId: string): Promise<WeddingArchiving> {
    const [wedding, row, { againDays }] = await Promise.all([
      this.records.require(principal, access, projectId),
      this.archivings.find(projectId),
      this.config.get("wedding_day.closing"),
    ]);
    return toWeddingArchiving(wedding, row, againDays, new Date());
  }

  async ask(principal: Principal, access: Access, projectId: string): Promise<WeddingArchiving> {
    await this.change(principal, access, projectId, async (held) => {
      assertReadToTheEnd(held);
      const { row, actorId, now, tx } = held;
      if (row?.askedAt && !row.refusedAt)
        throw errors.conflict("Somebody has asked for it already");
      await this.archivings.ask(projectId, actorId, now, tx);
      return { after: { archiving: "asked" }, result: null };
    });
    await this.notices.archiveAsked(projectId, staffId(principal));
    return this.read(principal, access, projectId);
  }

  async archive(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingArchiving> {
    const { askerId, left } = await this.change(principal, access, projectId, async (held) => {
      assertReadToTheEnd(held);
      const { row, actorId, now, tx } = held;
      const left = await this.archives.archive(projectId, now, actorId, tx);
      const after = { archived: true, familyTakenOff: left.length };
      return { action: "approve", after, result: { askerId: row?.askedBy ?? null, left } };
    });
    this.archives.follow(left);
    await this.notices.archived(projectId, askerId, staffId(principal));
    return this.read(principal, access, projectId);
  }

  async refuse(
    principal: Principal,
    access: Access,
    projectId: string,
    { reason }: ArchivingReason,
  ): Promise<WeddingArchiving> {
    const askerId = await this.change(principal, access, projectId, async (held) => {
      assertReadToTheEnd(held);
      const { row, actorId, now, tx } = held;
      if (!row?.askedAt || row.refusedAt) throw errors.conflict("Nobody has asked to archive it");
      await this.archivings.refuse(projectId, { by: actorId, at: now, reason }, tx);
      return { after: { archiving: "refused", reason }, result: row.askedBy };
    });
    await this.notices.archiveRefused(projectId, askerId, staffId(principal));
    return this.read(principal, access, projectId);
  }

  /** From today, for as many days as the setting says; one that is archived is not archived any more. */
  async letReadAgain(
    principal: Principal,
    access: Access,
    projectId: string,
    { reason }: ArchivingReason,
  ): Promise<WeddingArchiving> {
    const { againDays } = await this.config.get("wedding_day.closing");
    await this.change(principal, access, projectId, async ({ wedding, actorId, now, tx }) => {
      const readUntil = addDays(indiaDay(now), againDays);
      const until = endOfReading(readUntil);
      const { archivedAt, clientAccessUntil: reads } = wedding;
      if (archivedAt === null && reads !== null && reads >= until) {
        throw errors.conflict(`The family reads it until ${formatDay(indiaDay(reads))} already`);
      }
      await this.archives.letRead(projectId, until, actorId, tx);
      await this.archivings.again(projectId, { by: actorId, at: now, reason }, tx);
      return { after: { archived: false, readUntil, reason }, result: null };
    });
    const family = await this.records.familyOf(projectId);
    this.archives.follow(family.map(({ id }) => id));
    await this.notices.readAgain(projectId);
    return this.read(principal, access, projectId);
  }

  /** One change of a wedding that is held still, with its audit; what is asked of an open one is refused. */
  private async change<T>(
    principal: Principal,
    access: Access,
    projectId: string,
    make: (held: Held) => Promise<Said<T>>,
  ): Promise<T> {
    await this.records.require(principal, access, projectId);
    const actorId = staffId(principal);
    return this.prisma.$transaction(async (tx) => {
      const wedding = await this.records.lock(projectId, tx);
      if (wedding.status !== "closed") throw errors.conflict("This wedding isn’t closed");
      const row = await this.archivings.find(projectId, tx);
      const said = await make({ wedding, row, actorId, now: new Date(), tx });
      const { action = "update", after, result } = said;
      const before = { archived: wedding.archivedAt !== null };
      const about = { entityType: "wedding_project", entityId: projectId, projectId };
      await this.audit.record({ action, ...about, before, after }, tx);
      return result;
    });
  }
}
