import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_SHIFTS,
  onSiteRole,
  shiftTimesFault,
  type ShiftCreateRequest,
  type ShiftUpdateRequest,
  type WeddingRoster,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { SHIFT, SHIFTS } from "./roster-keys.js";
import { RosterNotices } from "./roster-notices.js";
import { Roster } from "./roster.service.js";
import { ShiftsRepository, type ShiftData, type ShiftRow } from "./shifts.repository.js";

/** One shift of one wedding. */
export interface ShiftAt {
  readonly projectId: string;
  readonly shiftId: string;
}

type Tx = Prisma.TransactionClient;
type Terms = ShiftCreateRequest;

const PERSON = { key: `${SHIFTS}.read`, path: "userId" } as const;

/** A stored shift in the words of a request. */
const termsOf = (row: ShiftRow): Terms => ({
  userId: row.userId,
  functionId: row.functionId,
  role: onSiteRole.parse(row.onSiteRole),
  startsAt: row.shiftStart.toISOString(),
  endsAt: row.shiftEnd.toISOString(),
  notes: row.notes,
});

const toStored = ({ role, startsAt, endsAt, ...terms }: Terms): ShiftData => ({
  ...terms,
  onSiteRole: role,
  shiftStart: new Date(startsAt),
  shiftEnd: new Date(endsAt),
});

/** Who is put where, and that they hear of it (TW-72, D-409). */
@Injectable()
export class Shifts {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: StandingFunctions,
    private readonly shifts: ShiftsRepository,
    private readonly roster: Roster,
    private readonly readers: TeamReaders,
    private readonly notices: RosterNotices,
    private readonly audit: AuditService,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    terms: ShiftCreateRequest,
  ): Promise<WeddingRoster> {
    await this.records.requireOpen(principal, access, projectId);
    await this.readers.assertOne(projectId, PERSON, terms.userId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      if ((await this.shifts.count(projectId, tx)) >= MAX_SHIFTS) {
        throw errors.conflict(`A wedding has ${MAX_SHIFTS} shifts at most`);
      }
      await this.write(principal, projectId, terms, tx);
    });
    return this.roster.read(principal, projectId);
  }

  async change(
    principal: Principal,
    access: Access,
    { projectId, shiftId }: ShiftAt,
    request: ShiftUpdateRequest,
  ): Promise<WeddingRoster> {
    await this.records.requireOpen(principal, access, projectId);
    if (request.userId) await this.readers.assertOne(projectId, PERSON, request.userId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.requireOn({ projectId, shiftId }, tx);
      const stored = termsOf(row);
      const { before, after } = changesOf(stored, request);
      if (!isChanged({ before, after })) return;
      const next = { ...stored, ...after };
      if (after.userId && row.toldAt) return this.giveAway(principal, projectId, { row, next }, tx);
      await this.assertTerms(projectId, next, tx);
      // Whoever is on it has to hear of the change; somebody who is there already stands beside whoever makes it.
      const status = row.status === "confirmed" ? "planned" : row.status;
      await this.shifts.update(shiftId, { ...toStored(next), status }, staffId(principal), tx);
      const event = { action: "update", entityType: SHIFT, entityId: shiftId } as const;
      await this.audit.record({ ...event, projectId, before, after }, tx);
    });
    return this.roster.read(principal, projectId);
  }

  /** Tells everybody for whom something is new, and nobody else. */
  async send(principal: Principal, access: Access, projectId: string): Promise<WeddingRoster> {
    await this.records.requireOpen(principal, access, projectId);
    const told = await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const rows = await this.shifts.toTell(projectId, tx);
      if (rows.length === 0) throw errors.conflict("Everybody knows their times already");
      await this.shifts.told(projectId, new Date(), tx);
      const people = [...new Set(rows.map(({ userId }) => userId))];
      const event = {
        action: "share",
        entityType: "wedding_project",
        entityId: projectId,
      } as const;
      const after = { roster: true, shifts: rows.length, people };
      await this.audit.record({ ...event, projectId, after }, tx);
      return people;
    });
    await this.notices.sent(projectId, told, staffId(principal));
    return this.roster.read(principal, projectId);
  }

  private async write(
    principal: Principal,
    projectId: string,
    terms: Terms,
    tx: Tx,
  ): Promise<void> {
    await this.assertTerms(projectId, terms, tx);
    const id = await this.shifts.add(projectId, toStored(terms), staffId(principal), tx);
    const event = { action: "create", entityType: SHIFT, entityId: id } as const;
    await this.audit.record({ ...event, projectId, after: terms }, tx);
  }

  /** Somebody else is on it now: whoever was told of it is taken off, so that they hear so, and the other gets their own. */
  private async giveAway(
    principal: Principal,
    projectId: string,
    { row, next }: { readonly row: ShiftRow; readonly next: Terms },
    tx: Tx,
  ): Promise<void> {
    await this.shifts.update(row.id, { status: "cancelled" }, staffId(principal), tx);
    const event = { action: "update", entityType: SHIFT, entityId: row.id } as const;
    const before = { status: row.status };
    const after = { status: "cancelled", givenTo: next.userId };
    await this.audit.record({ ...event, projectId, before, after }, tx);
    await this.write(principal, projectId, next, tx);
  }

  /** A shift that is still to be worked. One that was taken off, or that somebody is on, is not changed into another. */
  private async requireOn({ projectId, shiftId }: ShiftAt, tx: Tx): Promise<ShiftRow> {
    const row = await this.shifts.find(projectId, shiftId, tx);
    if (!row) throw errors.notFound();
    if (row.status === "cancelled")
      throw errors.conflict("They are off this shift. Put them back first");
    return row;
  }

  private async assertTerms(projectId: string, terms: Terms, tx: Tx): Promise<void> {
    const fault = shiftTimesFault(terms.startsAt, terms.endsAt);
    if (fault) throw errors.validation([{ path: "endsAt", message: fault }]);
    if (terms.functionId) await this.functions.requireOne(projectId, terms.functionId, tx);
  }
}
