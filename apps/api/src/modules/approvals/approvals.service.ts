import { Injectable } from "@nestjs/common";
import {
  errors,
  type ApprovalEvidence,
  type ApprovalListQuery,
  type ApprovalOnBehalfRequest,
  type ApprovalUpdateRequest,
  type DocumentLinkView,
  type StaffApproval,
  type StaffApprovalList,
} from "@ampm/core";
import { canTransition } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { recordScope } from "../../db/scoping.js";
import { isoDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingApprovers } from "../../policy/wedding-approvers.js";
import type { DocumentOwner } from "../documents/documents.repository.js";
import { DocumentsService } from "../documents/documents.service.js";
import { ApprovalAnswers, notWaiting } from "./approval-answers.service.js";
import { chosenDay } from "./approval-days.js";
import { ApprovalRegistry, recordOf } from "./approval-registry.js";
import { assertWeddingOpen } from "./approval-requests.service.js";
import { ApprovalsRepository, type ApprovalRow } from "./approvals.repository.js";
import { toStaffApproval } from "./approvals.view.js";

const evidenceOwner = (approvalId: string): DocumentOwner => ({
  ownerType: "approval",
  ownerId: approvalId,
});

/**
 * The team's approvals (TW-43, AC-06.6): what each family was asked, who has answered, the day to answer by,
 * and writing down an answer one of the family gave on a call or in a message. Whose answer it is and who
 * wrote it down are both kept, with a note or the document that shows it (Q5).
 */
@Injectable()
export class ApprovalsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approvals: ApprovalsRepository,
    private readonly answers: ApprovalAnswers,
    private readonly registry: ApprovalRegistry,
    private readonly approvers: WeddingApprovers,
    private readonly documents: DocumentsService,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    query: ApprovalListQuery,
  ): Promise<StaffApprovalList> {
    const scope = recordScope(principal, access.scope).where;
    const { rows, nextCursor } = await this.approvals.list(scope, query);
    return { items: await this.views(rows), nextCursor };
  }

  async get(principal: Principal, access: Access, id: string): Promise<StaffApproval> {
    return this.view(await this.require(principal, access, id));
  }

  /** The approval of a record its reader has already been shown to reach; null when it has none. */
  async ofRecord(approvalId: string | null): Promise<StaffApproval | null> {
    const row = approvalId === null ? null : await this.approvals.find(approvalId, {});
    return row === null ? null : this.view(row);
  }

  /** The approvals of a record with a history of them, in the order they are named; its reader reaches it. */
  async ofRecords(approvalIds: readonly string[]): Promise<StaffApproval[]> {
    return this.views(await this.approvals.named(approvalIds, {}));
  }

  /** Moves the day to answer by. The reminder starts again, since the day it was for has changed. */
  async update(
    principal: Principal,
    access: Access,
    id: string,
    { answerBy }: ApprovalUpdateRequest,
  ): Promise<StaffApproval> {
    const row = await this.requireWaiting(principal, access, id);
    const { projectId } = row;
    const subject = this.registry.of(row.recordType);
    const lastDay = await subject.lastDay(row.recordId);
    const day = chosenDay(answerBy, lastDay, new Date(), subject.late);
    await this.prisma.$transaction(async (tx) => {
      if (!(await this.approvals.moveAnswerBy(id, day, staffId(principal), tx))) {
        throw errors.conflict("This was answered a moment ago. Look again");
      }
      const images = { before: { answerBy: isoDay(row.answerBy) }, after: { answerBy } };
      await this.auditDay(id, projectId, images, tx);
    });
    return this.get(principal, access, id);
  }

  /** Writes down the answer one of the family gave outside the app (P-9). */
  async recordAnswer(
    principal: Principal,
    access: Access,
    id: string,
    request: ApprovalOnBehalfRequest,
  ): Promise<StaffApproval> {
    const row = await this.requireWaiting(principal, access, id);
    const { projectId } = row;
    const { approverUserId, decision, comment, evidenceDocumentId = null } = request;
    if (
      !canTransition(toPolicyPrincipal(principal), "approval", "submitted", decision, { projectId })
    ) {
      throw errors.forbidden();
    }
    await this.assertNamed(id, projectId, approverUserId, evidenceDocumentId);
    const recordedOnBehalfBy = staffId(principal);
    await this.answers.give(row, {
      approverUserId,
      decision,
      comment,
      recordedOnBehalfBy,
      evidenceDocumentId,
    });
    return this.get(principal, access, id);
  }

  /**
   * Keeps the message or letter that shows an answer, to name when it is written down. It is stored as its
   * own file, so it is checked and scanned like any other before the answer rests on it.
   */
  async addEvidence(
    principal: Principal,
    access: Access,
    id: string,
    bytes: Buffer,
  ): Promise<ApprovalEvidence> {
    const { project } = await this.requireWaiting(principal, access, id);
    const document = await this.documents.store(
      {
        owner: evidenceOwner(id),
        accountId: project.accountId,
        projectId: project.id,
        documentType: "other",
        title: "How the family answered",
        bytes,
        previousVersionId: null,
      },
      staffId(principal),
      async () => undefined, // The answer that names it points at it.
    );
    return { documentId: document.id };
  }

  /** A 15-minute link to a file kept with this approval; the team's alone. */
  async evidenceLink(
    principal: Principal,
    access: Access,
    id: string,
    documentId: string,
  ): Promise<DocumentLinkView> {
    await this.require(principal, access, id);
    return this.documents.mintLink(documentId, evidenceOwner(id), staffId(principal));
  }

  /** The person answered for approves for this wedding, and the file is one kept with this approval. */
  private async assertNamed(
    id: string,
    projectId: string,
    approverUserId: string,
    evidenceDocumentId: string | null,
  ): Promise<void> {
    const approvers = await this.approvers.of([projectId]);
    if (!approvers.some(({ userId }) => userId === approverUserId)) {
      throw errors.validation([
        { path: "approverUserId", message: "Choose someone who can approve for this wedding" },
      ]);
    }
    if (evidenceDocumentId === null) return;
    if (await this.documents.belongs(evidenceDocumentId, evidenceOwner(id))) return;
    throw errors.validation([
      { path: "evidenceDocumentId", message: "Attach the file to this approval first" },
    ]);
  }

  private async view(row: ApprovalRow): Promise<StaffApproval> {
    const [only] = await this.views([row]);
    if (!only) throw errors.notFound();
    return only;
  }

  private async views(rows: readonly ApprovalRow[]): Promise<StaffApproval[]> {
    const [records, approvers] = await Promise.all([
      this.registry.describe(rows),
      this.approvers.of(rows.map(({ projectId }) => projectId)),
    ]);
    return rows.map((row) => toStaffApproval(row, recordOf(row, records), approvers));
  }

  private async require(principal: Principal, access: Access, id: string): Promise<ApprovalRow> {
    const row = await this.approvals.find(id, recordScope(principal, access.scope).where);
    if (!row) throw errors.notFound();
    return row;
  }

  /** One in the caller's scope that still waits, on a wedding that is under way (409 otherwise). */
  private async requireWaiting(
    principal: Principal,
    access: Access,
    id: string,
  ): Promise<ApprovalRow> {
    const row = await this.require(principal, access, id);
    if (row.status !== "submitted") throw notWaiting(row);
    assertWeddingOpen(row.project);
    return row;
  }

  private async auditDay(
    entityId: string,
    projectId: string,
    images: { before: { answerBy: string }; after: { answerBy: string } },
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record(
      {
        action: "update",
        entityType: "approval",
        entityId,
        projectId,
        ...images,
        maskImages: false,
      },
      tx,
    );
  }
}
