import { Injectable } from "@nestjs/common";
import {
  clientRequestTitle,
  errors,
  type ClientRequestCounts,
  type ClientRequestCreate,
  type ClientRequestDetail,
  type ClientRequestList,
  type ClientRequestListQuery,
  type ClientRequestMessage,
  type ClientRequestMessageListQuery,
  type ClientRequestMessagePage,
  type ClientRequestStatus,
} from "@ampm/core";
import { canMoveRequest, hasTransition, weddingRequestTypes } from "@ampm/policy";

import { PrismaService } from "../../db/prisma.service.js";
import { withItsFunction } from "../../db/wedding-functions.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { entitlementGate } from "../../policy/entitlement-gate.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { familyWeddingsWhere, weddingAccess } from "../../policy/wedding-state.js";
import { CommentsRepository, type CommentRow } from "../comments/comments.repository.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import type { LockedWedding } from "../projects/wedding-hotels.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import {
  ClientRequestsRepository,
  peopleOf,
  type RequestPatch,
  type RequestRow,
} from "./client-requests.repository.js";
import { toDetail, toMessage, toRequest } from "./client-requests.view.js";
import { RequestNotices } from "./request-notices.js";

const ENTITY = "client_request";
/** Nothing more is said about one of these; the family asks again instead. */
const FINISHED: ReadonlySet<ClientRequestStatus> = new Set([
  "rejected",
  "implemented",
  "closed",
  "withdrawn",
]);

const subjectOf = (id: string) => ({ entityType: ENTITY, entityId: id }) as const;

/** What a request is once AMPM has to look at it again, or no more. */
const unanswered = (status: ClientRequestStatus): RequestPatch => ({
  status,
  statusSince: new Date(),
  outcome: null,
  respondedByUserId: null,
  respondedAt: null,
});

/** Refuses what this wedding no longer takes (permission-matrix §3): one that is over takes calls for help alone. */
function assertTakes(wedding: LockedWedding, type: ClientRequestCreate["requestType"]): void {
  const types = weddingRequestTypes(weddingAccess(wedding, new Date()));
  if (types.includes(type)) return;
  if (types.length === 0) throw errors.notFound();
  throw errors.conflict("Your wedding is over, so you can only ask AMPM for help here now");
}

/**
 * What a wedding's family asks of AMPM (CP-36, CP-37; Flow 6). Both of its representatives read every request
 * and may write in it; whoever asked may take it back. Another wedding's is the 404 of one that is not there,
 * and so is a demo prospect's, whose questions go to Sales in the chat. A hold stops none of it.
 */
@Injectable()
export class FamilyRequestsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly requests: ClientRequestsRepository,
    private readonly comments: CommentsRepository,
    private readonly weddings: ClientWeddingsService,
    private readonly records: WeddingRecords,
    private readonly notices: RequestNotices,
    private readonly audit: AuditService,
  ) {}

  async list(principal: Principal, query: ClientRequestListQuery): Promise<ClientRequestList> {
    const { scope } = this.family(principal);
    const { rows, nextCursor } = await this.requests.list(scope, query);
    return { items: rows.map(toRequest), nextCursor };
  }

  counts(principal: Principal): Promise<ClientRequestCounts> {
    return this.requests.counts(this.family(principal).scope);
  }

  async get(principal: Principal, id: string): Promise<ClientRequestDetail> {
    return this.detail(principal, await this.own(principal, id));
  }

  async create(principal: Principal, request: ClientRequestCreate): Promise<ClientRequestDetail> {
    const { userId } = this.family(principal);
    const { projectId, requestType, topic, functionId } = request;
    await this.weddings.requireOwn(principal, projectId);
    const row = await withItsFunction(
      this.prisma.$transaction(async (tx) => {
        assertTakes(await this.records.lock(projectId, tx), requestType);
        const title = clientRequestTitle(request.description);
        const made = await this.requests.create(
          { ...request, title, requestedByUserId: userId },
          tx,
        );
        const after = { number: made.number, requestType, topic, functionId, title };
        await this.audit.record(
          { action: "create", entityType: ENTITY, entityId: made.id, projectId, after },
          tx,
        );
        return made;
      }),
    );
    await this.notices.sent(row);
    return this.detail(principal, row);
  }

  async messages(
    principal: Principal,
    id: string,
    query: ClientRequestMessageListQuery,
  ): Promise<ClientRequestMessagePage> {
    await this.own(principal, id);
    const { rows, nextCursor } = await this.comments.page(subjectOf(id), query, false);
    return { items: rows.map(toMessage), nextCursor };
  }

  /** Writes back. One that waited for the family, or was answered, goes back to be checked with it. */
  async reply(principal: Principal, id: string, body: string): Promise<ClientRequestMessage> {
    const { userId } = this.family(principal);
    const { row, comment } = await this.change(principal, id, async (stored, tx) => {
      if (FINISHED.has(stored.status)) {
        throw errors.conflict("This request is finished. Ask again if you need something else.");
      }
      const line = { subject: subjectOf(id), authorUserId: userId, body, isInternal: false };
      const written: CommentRow = await this.comments.create(line, tx);
      const goesBack = this.may(principal, stored, "under_review");
      if (goesBack) await this.move(stored, "under_review", userId, tx);
      return { row: stored, comment: written };
    });
    await this.notices.replied(row);
    return toMessage(comment);
  }

  /** Takes a request back, for whoever asked, until it is settled for good. */
  async withdraw(principal: Principal, id: string): Promise<ClientRequestDetail> {
    const { userId } = this.family(principal);
    const row = await this.change(principal, id, async (stored, tx) => {
      if (!hasTransition(ENTITY, stored.status, "withdrawn")) {
        const isBack = stored.status === "withdrawn";
        throw errors.conflict(
          isBack ? "This request was taken back already" : "This request is finished already",
        );
      }
      if (!this.may(principal, stored, "withdrawn")) {
        throw errors.forbidden(`Only ${stored.requestedBy.name} can take this back`);
      }
      return this.move(stored, "withdrawn", userId, tx);
    });
    await this.notices.withdrawn(row);
    return this.detail(principal, row);
  }

  private async move(
    { id, projectId, status }: RequestRow,
    to: "under_review" | "withdrawn",
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<RequestRow> {
    const moved = await this.requests.update(id, unanswered(to), actorId, tx);
    const event = { action: "update", entityType: ENTITY, entityId: id, projectId } as const;
    await this.audit.record({ ...event, before: { status }, after: { status: to } }, tx);
    return moved;
  }

  /** Runs one change of a request of theirs, on the row as it then stands. */
  private async change<T>(
    principal: Principal,
    id: string,
    work: (row: RequestRow, tx: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    await this.own(principal, id);
    return this.prisma.$transaction(async (tx) => {
      await this.requests.lock(id, tx);
      return work(await this.own(principal, id, tx), tx);
    });
  }

  private may(principal: Principal, row: RequestRow, to: ClientRequestStatus): boolean {
    return canMoveRequest(toPolicyPrincipal(principal), peopleOf(row), row.status, to);
  }

  private detail(principal: Principal, row: RequestRow): ClientRequestDetail {
    return toDetail(row, {
      canReply: !FINISHED.has(row.status),
      canWithdraw: this.may(principal, row, "withdrawn"),
    });
  }

  private async own(
    principal: Principal,
    id: string,
    tx?: Prisma.TransactionClient,
  ): Promise<RequestRow> {
    const row = await this.requests.find(id, this.family(principal).scope, tx);
    if (!row) throw errors.notFound();
    return row;
  }

  /** The caller, and the requests of the weddings they still read. */
  private family(principal: Principal): { userId: string; scope: Prisma.ClientRequestWhereInput } {
    if (principal.type !== "client") throw errors.notFound();
    const { userId } = entitlementGate(principal, "wedding_workspace", false);
    const project = familyWeddingsWhere(userId, new Date());
    return { userId, scope: { deletedAt: null, project } };
  }
}
