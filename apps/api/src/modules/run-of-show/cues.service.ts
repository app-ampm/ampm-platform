import { Injectable } from "@nestjs/common";
import {
  cueTimesFault,
  errors,
  MAX_CUES,
  type CueCreateRequest,
  type CueUpdateRequest,
  type WeddingRunOfShow,
} from "@ampm/core";
import { can } from "@ampm/policy";

import { changesOf, isChanged } from "../../common/changes.js";
import { toHolder } from "../../common/day-holder.js";
import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ChosenVendors } from "../vendors/options/chosen-vendors.service.js";
import { CuesRepository, type CueData, type CueRow } from "./cues.repository.js";
import { CUE, CUES } from "./run-of-show-keys.js";
import { RunOfShow } from "./run-of-show.service.js";

/** One cue of one wedding. */
export interface CueAt {
  readonly projectId: string;
  readonly cueId: string;
}

type Tx = Prisma.TransactionClient;
type Terms = Required<CueUpdateRequest>;

const CALLER = { key: `${CUES}.read`, path: "caller" } as const;
export const TOO_MANY_CUES = `A function has ${MAX_CUES} moments at most`;

/** A stored cue in the words of a request. */
const termsOf = (row: CueRow): Terms => ({
  title: row.cue,
  startsAt: row.plannedStart.toISOString(),
  endsAt: row.plannedEnd?.toISOString() ?? null,
  notes: row.notes,
  caller:
    (row.ownerUserId && { userId: row.ownerUserId }) ||
    (row.ownerName && { name: row.ownerName }) ||
    null,
  vendorOptionId: row.vendorAssignmentId,
});

const toStored = ({ title, startsAt, endsAt, notes, caller, vendorOptionId }: Terms): CueData => ({
  cue: title,
  plannedStart: new Date(startsAt),
  plannedEnd: endsAt === null ? null : new Date(endsAt),
  notes,
  ...toHolder(caller),
  vendorAssignmentId: vendorOptionId,
});

/** What a cue of the run of show says (TW-73, D-407): what happens, when, who calls it and for which vendor. */
@Injectable()
export class Cues {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: StandingFunctions,
    private readonly cues: CuesRepository,
    private readonly runOfShow: RunOfShow,
    private readonly vendors: ChosenVendors,
    private readonly readers: TeamReaders,
    private readonly audit: AuditService,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    { functionId, ...terms }: CueCreateRequest,
  ): Promise<WeddingRunOfShow> {
    await this.records.requireOpen(principal, access, projectId);
    await this.assertCaller(projectId, terms.caller);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const at = { projectId, functionId };
      await this.functions.requireOne(projectId, functionId, tx);
      await this.assertTerms(projectId, terms, tx);
      const sheet = await this.cues.sheet(at, tx);
      if (sheet.length >= MAX_CUES) throw errors.conflict(TOO_MANY_CUES);
      const sequence = nextSequence(sheet);
      const id = await this.cues.add({ ...at, sequence }, toStored(terms), staffId(principal), tx);
      const event = { action: "create", entityType: CUE, entityId: id } as const;
      await this.audit.record({ ...event, projectId, after: { functionId, ...terms } }, tx);
    });
    return this.runOfShow.read(principal, projectId);
  }

  async change(
    principal: Principal,
    access: Access,
    { projectId, cueId }: CueAt,
    request: CueUpdateRequest,
  ): Promise<WeddingRunOfShow> {
    await this.records.requireOpen(principal, access, projectId);
    await this.assertCaller(projectId, request.caller ?? null);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.requireCue(principal, { projectId, cueId }, tx);
      const stored = termsOf(row);
      const { before, after } = changesOf(stored, request);
      if (!isChanged({ before, after })) return;
      const next = { ...stored, ...after };
      this.assertKeepsVendor(principal, projectId, next);
      await this.assertTerms(projectId, { ...next, vendorOptionId: after.vendorOptionId }, tx);
      await this.cues.update(cueId, toStored(next), staffId(principal), tx);
      const event = { action: "update", entityType: CUE, entityId: cueId } as const;
      await this.audit.record({ ...event, projectId, before, after }, tx);
    });
    return this.runOfShow.read(principal, projectId);
  }

  async remove(principal: Principal, access: Access, at: CueAt): Promise<WeddingRunOfShow> {
    const { projectId, cueId } = at;
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.requireCue(principal, at, tx);
      await this.cues.update(cueId, { deletedAt: new Date() }, staffId(principal), tx);
      const event = { action: "delete", entityType: CUE, entityId: cueId } as const;
      await this.audit.record({ ...event, projectId, before: termsOf(row) }, tx);
    });
    return this.runOfShow.read(principal, projectId);
  }

  /** A cue the reader may work on; one that is no vendor's does not exist for a Vendor Coordinator. */
  private async requireCue(
    principal: Principal,
    { projectId, cueId }: CueAt,
    tx: Tx,
  ): Promise<CueRow> {
    const row = await this.cues.find(projectId, cueId, tx);
    if (row && (row.vendorAssignmentId || this.readsAll(principal, projectId))) return row;
    throw errors.notFound();
  }

  /** A Vendor Coordinator works on vendors' cues, and would lose from sight one taken from its vendor. */
  private assertKeepsVendor(principal: Principal, projectId: string, next: Terms): void {
    if (next.vendorOptionId !== null || this.readsAll(principal, projectId)) return;
    const message = "Keep a vendor on it. Whoever runs the wedding can take it off";
    throw errors.validation([{ path: "vendorOptionId", message }]);
  }

  private readsAll(principal: Principal, projectId: string): boolean {
    return can(toPolicyPrincipal(principal), `${CUES}.read`, { projectId });
  }

  private async assertCaller(projectId: string, caller: Terms["caller"]): Promise<void> {
    if (caller && "userId" in caller) {
      await this.readers.assertOne(projectId, CALLER, caller.userId);
    }
  }

  private async assertTerms(
    projectId: string,
    terms: Pick<Terms, "startsAt" | "endsAt"> & { readonly vendorOptionId?: string | null },
    tx: Tx,
  ): Promise<void> {
    const fault = cueTimesFault(terms.startsAt, terms.endsAt);
    if (fault) throw errors.validation([{ path: "endsAt", message: fault }]);
    await this.vendors.assertOne(projectId, terms.vendorOptionId, tx);
  }
}

/** After every other of its sheet, for two at the same minute. */
export const nextSequence = (sheet: readonly CueRow[]): number =>
  Math.max(0, ...sheet.map(({ sequence }) => sequence)) + 1;
