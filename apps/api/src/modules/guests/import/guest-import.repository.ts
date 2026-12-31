import { Injectable } from "@nestjs/common";
import {
  errors,
  GUEST_IMPORT_TTL_HOURS,
  guestImportColumnKind,
  type GuestImportResult,
} from "@ampm/core";
import { z } from "zod";

import { PrismaService } from "../../../db/prisma.service.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { fullName } from "../guest-name.js";
import { momentsApart } from "../moments-apart.js";
import type { FileTable } from "./import-file.js";
import type { ImportHousehold, KnownGuest } from "./import-plan.js";

type Tx = Prisma.TransactionClient;

const HOUR_MS = 60 * 60 * 1000;
/** Far below the most values one statement takes: a guest has some twenty. */
const ROWS_AT_ONCE = 500;
const GONE = "This file was read too long ago. Choose it again.";
const ADDED = "The guests in this file have been added already.";

/** A file's table as its job keeps it until it is added. */
const storedTable = z
  .object({
    version: z.literal(1),
    columns: z.array(
      z
        .object({ index: z.number().int(), header: z.string(), kind: guestImportColumnKind })
        .strict(),
    ),
    rows: z.array(z.object({ line: z.number().int(), cells: z.array(z.string()) }).strict()),
  })
  .strict();

/** Whose file it is: only the person who sent it adds it, to the wedding they sent it for. */
export interface ImportRef {
  readonly projectId: string;
  readonly importId: string;
  readonly actorId: string;
}

/** A household that was added, with its people in the order of the file. */
export interface AddedHousehold {
  readonly id: string;
  readonly guestIds: readonly string[];
}

/**
 * The files of guests that were read (`import_jobs`, D-360), and what is added of them. A file's rows are kept only
 * until they are added, another file takes their place, or a day has gone (`HotelImportPlanSweepService`).
 */
@Injectable()
export class GuestImportRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Keeps a file's rows to be added, and clears those this person sent before. */
  async keep(projectId: string, table: FileTable, actorId: string): Promise<string> {
    const planJson = {
      version: 1,
      columns: table.columns.map((column) => ({ ...column })),
      rows: table.rows.map(({ line, cells }) => ({ line, cells: [...cells] })),
    };
    const by = { importType: "guests", createdBy: actorId, status: "validating" } as const;
    return this.prisma.$transaction(async (tx) => {
      await tx.importJob.updateMany({
        where: { ...by, planJson: { not: Prisma.DbNull } },
        data: { planJson: Prisma.DbNull, updatedBy: actorId },
      });
      const data = { ...by, projectId, rowCount: table.rows.length, planJson };
      const { id } = await tx.importJob.create({ data, select: { id: true } });
      return id;
    });
  }

  /** The rows of this person's file; 404 when it is not theirs, 409 when it was added or is too old. */
  async read(
    { projectId, importId: id, actorId }: ImportRef,
    tx: Tx = this.prisma,
  ): Promise<FileTable> {
    const job = await tx.importJob.findFirst({
      where: { id, projectId, importType: "guests", createdBy: actorId, deletedAt: null },
      select: { status: true, createdAt: true, planJson: true },
    });
    if (!job) throw errors.notFound();
    if (job.status === "applied") throw errors.conflict(ADDED);
    const isOld = Date.now() > job.createdAt.getTime() + GUEST_IMPORT_TTL_HOURS * HOUR_MS;
    const stored = storedTable.safeParse(job.planJson);
    if (isOld || !stored.success) throw errors.conflict(GONE);
    return stored.data;
  }

  /** Marks a file as added, and clears its rows. */
  async finish(id: string, result: GuestImportResult, actorId: string, tx: Tx): Promise<void> {
    await tx.importJob.update({
      where: { id },
      data: {
        status: "applied",
        planJson: Prisma.DbNull,
        errorReportJson: { ...result },
        updatedBy: actorId,
      },
    });
  }

  /** Everybody on the wedding's list, as far as somebody new can look like them. */
  async known(projectId: string, tx: Tx = this.prisma): Promise<KnownGuest[]> {
    const rows = await tx.guest.findMany({
      where: { projectId, deletedAt: null },
      orderBy: { id: "asc" },
      select: {
        firstName: true,
        lastName: true,
        phone: true,
        whatsappNumber: true,
        email: true,
        household: { select: { name: true } },
      },
    });
    return rows.map(({ phone, whatsappNumber, email, household, ...name }) => ({
      name: fullName(name),
      household: household.name,
      phones: [phone, whatsappNumber].filter((number) => number !== null),
      email,
    }));
  }

  /** One import at a time for each wedding, so the second sees whom the first has added. */
  async hold(projectId: string, tx: Tx): Promise<void> {
    const key = `ampm.guest_import:${projectId}`;
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text AS locked`;
  }

  /** Puts households on the list with their people, the first of each its main contact. */
  async add(
    projectId: string,
    households: readonly ImportHousehold[],
    actorId: string,
    tx: Tx,
  ): Promise<AddedHousehold[]> {
    const by = { projectId, source: "import", createdBy: actorId } as const;
    // The list and each household read in the order of the file.
    const next = momentsApart();
    const added = households.map(({ guests, ...household }) => {
      const group = { ...household, ...by, ...next() };
      const people = guests.map(({ functionIds: _askedTo, ...guest }, index) => ({
        ...guest,
        ...by,
        ...next(),
        familyGroupId: group.id,
        isGroupPrimary: index === 0,
      }));
      return { group, people };
    });
    for (const data of inParts(added.map(({ group }) => group))) {
      await tx.familyGroup.createMany({ data });
    }
    for (const data of inParts(added.flatMap(({ people }) => people))) {
      await tx.guest.createMany({ data });
    }
    return added.map(({ group, people }) => ({
      id: group.id,
      guestIds: people.map(({ id }) => id),
    }));
  }
}

function inParts<T>(rows: readonly T[]): T[][] {
  const parts: T[][] = [];
  for (let at = 0; at < rows.length; at += ROWS_AT_ONCE)
    parts.push(rows.slice(at, at + ROWS_AT_ONCE));
  return parts;
}
