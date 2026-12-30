import { Injectable } from "@nestjs/common";
import {
  errors,
  incidentCategory,
  isIncidentOpen,
  isIncidentSerious,
  MAX_INCIDENTS,
  type IncidentCreateRequest,
  type IncidentNoteRequest,
  type IncidentUpdateRequest,
  type WeddingIncidents,
} from "@ampm/core";
import { can } from "@ampm/policy";

import type { FromList } from "../../common/as-seen.js";
import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { whenItHappened } from "../../common/when-it-happened.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { IncidentBoard } from "./incident-board.service.js";
import { IncidentHolders, type StoredIncidentHolder } from "./incident-holders.service.js";
import { INCIDENT, INCIDENTS } from "./incident-keys.js";
import { IncidentNotices } from "./incident-notices.js";
import {
  asRecorded,
  IncidentRecord,
  type IncidentAt,
  type IncidentStep,
} from "./incident-record.service.js";
import {
  IncidentsRepository,
  type IncidentLineData,
  type IncidentRow,
} from "./incidents.repository.js";

type Terms = Required<IncidentUpdateRequest>;

/** The id a phone gave what it made without a signal (D-413): the same one sent twice is made once. */
interface Given extends FromList {
  readonly id?: string;
}

interface Write {
  readonly projectId: string;
  readonly actorId: string;
  readonly tx: Prisma.TransactionClient;
}

const TOO_MANY = `A wedding holds ${MAX_INCIDENTS} incidents at most`;
const FIXED = "It is fixed. Open it again to change what it says";
const NOT_YOURS = "Only whoever runs the wedding can change this";

/** A stored incident in the words of a request. */
const termsOf = (row: IncidentRow): Terms => ({
  functionId: row.functionId,
  category: incidentCategory.parse(row.category),
  severity: row.severity,
  title: row.title,
  description: row.description,
  nextCheckAt: row.nextCheckAt?.toISOString() ?? null,
  isShownToFamily: row.clientVisible,
});

/** What went wrong at a wedding, as it is reported, put right and written about (TW-75, AC-14.1, D-411). */
@Injectable()
export class Incidents {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: StandingFunctions,
    private readonly incidents: IncidentsRepository,
    private readonly holders: IncidentHolders,
    private readonly record: IncidentRecord,
    private readonly board: IncidentBoard,
    private readonly notices: IncidentNotices,
    private readonly audit: AuditService,
  ) {}

  /** Anybody on the wedding reports one, and may say at once who sees to it. */
  async report(
    principal: Principal,
    access: Access,
    projectId: string,
    request: IncidentCreateRequest & Given,
  ): Promise<WeddingIncidents> {
    await this.records.requireOpen(principal, access, projectId);
    const { severity, functionId, id, writeDown } = request;
    const actorId = staffId(principal);
    const held = writeDown
      ? await this.holders.ifThere(projectId, request.holder)
      : await this.holders.toStored(projectId, request.holder);
    const isNew = await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      await writeDown?.(tx);
      const known = id && (await this.incidents.find({ projectId, incidentId: id }, tx));
      if (known && known.reportedByUserId === actorId) return false;
      if (functionId) await this.functions.requireOne(projectId, functionId, tx);
      if ((await this.incidents.count(projectId, tx)) >= MAX_INCIDENTS) {
        throw errors.conflict(TOO_MANY);
      }
      await this.add({ projectId, actorId, tx }, request, held);
      return true;
    });
    if (isNew) await this.tellOfNew({ projectId, actorId }, severity, held.assignedUserId);
    return this.board.read(projectId);
  }

  /** Whoever runs the wedding changes what one says; whoever has it, when they look at it again. */
  async change(
    principal: Principal,
    access: Access,
    at: IncidentAt,
    request: IncidentUpdateRequest,
  ): Promise<WeddingIncidents> {
    const { projectId } = at;
    await this.records.requireOpen(principal, access, projectId);
    if (request.functionId) await this.assertFunction(projectId, request.functionId);
    const actorId = staffId(principal);
    let isSerious = false;
    await this.record.write(at, actorId, (row) => {
      const { before, after } = changesOf(termsOf(row), request);
      if (!isChanged({ before, after })) return null;
      this.assertMayChange(principal, projectId, row, Object.keys(after));
      isSerious = after.severity !== undefined && becomesSerious(row, after.severity);
      const { isShownToFamily, nextCheckAt, ...said } = after;
      const patch = {
        ...said,
        ...(nextCheckAt !== undefined && { nextCheckAt: nextCheckAt && new Date(nextCheckAt) }),
        ...(isShownToFamily !== undefined && { clientVisible: isShownToFamily }),
      };
      return { patch, before, after };
    });
    if (isSerious) await this.notices.reported({ projectId, actorId }, "high", null);
    return this.board.read(projectId);
  }

  /** Somebody writes about it, whether it is fixed or not, for everybody who reads it. */
  async note(
    principal: Principal,
    access: Access,
    at: IncidentAt,
    { text, happenedAt, id, writeDown }: IncidentNoteRequest & Given,
  ): Promise<WeddingIncidents> {
    const { projectId } = at;
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    const change = ({ updates, reportedAt }: IncidentRow): IncidentStep | null => {
      if (id !== undefined && updates.some((line) => line.id === id)) return null;
      const when = whenItHappened(happenedAt, new Date(), reportedAt);
      const line = { kind: "note", happenedAt: when, authorUserId: actorId, body: text } as const;
      const after = { note: true, happenedAt: when.toISOString() };
      return { patch: {}, line: { ...line, ...(id && { id }) }, before: {}, after };
    };
    const { row, isChanged } = await this.record.write(at, actorId, change, writeDown);
    if (isChanged) await this.notices.said({ projectId, actorId }, row);
    return this.board.read(projectId);
  }

  /** Writes a new one with its first lines, in the transaction that holds the wedding. */
  private async add(
    { projectId, actorId, tx }: Write,
    { happenedAt, id, holder: _asked, writeDown: _written, ...said }: IncidentCreateRequest & Given,
    { toName, ...who }: StoredIncidentHolder,
  ): Promise<void> {
    const at = whenItHappened(happenedAt, new Date());
    const status = toName ? "assigned" : "open";
    const row = { ...said, ...who, status, reportedByUserId: actorId, reportedAt: at } as const;
    const incidentId = await this.incidents.add(
      projectId,
      { ...row, ...(id && { id }) },
      actorId,
      tx,
    );
    const line = { authorUserId: actorId, happenedAt: at };
    const lines: IncidentLineData[] = [
      { ...line, kind: "reported" },
      ...(toName ? [{ ...line, kind: "given", toName } as const] : []),
    ];
    await this.incidents.addLines(incidentId, lines, tx);
    const event = { action: "create", entityType: INCIDENT, entityId: incidentId } as const;
    const after = asRecorded({ ...said, status, happenedAt: at.toISOString() });
    await this.audit.record({ ...event, projectId, after }, tx);
  }

  private async tellOfNew(
    by: { readonly projectId: string; readonly actorId: string },
    severity: IncidentCreateRequest["severity"],
    holderId: string | null,
  ): Promise<void> {
    await this.notices.reported(by, severity, holderId);
    if (holderId) await this.notices.given(by, holderId);
  }

  private async assertFunction(projectId: string, functionId: string): Promise<void> {
    await this.prisma.$transaction((tx) => this.functions.requireOne(projectId, functionId, tx));
  }

  private assertMayChange(
    principal: Principal,
    projectId: string,
    row: IncidentRow,
    fields: readonly string[],
  ): void {
    const runsIt = can(toPolicyPrincipal(principal), `${INCIDENTS}.update`, { projectId });
    const hasIt = row.assignedUserId === staffId(principal);
    if (!runsIt && !(hasIt && fields.every((field) => field === "nextCheckAt"))) {
      throw errors.forbidden(NOT_YOURS);
    }
    const isOnlyShown = row.status === "resolved" && fields.every((f) => f === "isShownToFamily");
    if (!isIncidentOpen(row.status) && !isOnlyShown) throw errors.conflict(FIXED);
  }
}

/** It was not serious, and is now. */
const becomesSerious = (row: IncidentRow, severity: IncidentRow["severity"]): boolean =>
  isIncidentSerious(severity) && !isIncidentSerious(row.severity);
