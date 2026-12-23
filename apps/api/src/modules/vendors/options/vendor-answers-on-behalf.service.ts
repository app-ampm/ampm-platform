import { Injectable } from "@nestjs/common";
import {
  errors,
  type DocumentLinkView,
  type VendorDecisionEvidence,
  type VendorDecisionOnBehalfRequest,
  type VendorOptionItem,
} from "@ampm/core";
import { vendorDecisionsFrom } from "@ampm/policy";

import type { Access } from "../../../common/request-context.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { WeddingApprovers } from "../../../policy/wedding-approvers.js";
import type { DocumentOwner } from "../../documents/documents.repository.js";
import { DocumentsService } from "../../documents/documents.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { VendorAnswers } from "./vendor-answers.service.js";
import { VendorOptionsReads, type OptionAt } from "./vendor-options-reads.service.js";
import { VendorOptionsRepository, type VendorOptionRow } from "./vendor-options.repository.js";

const evidenceOwner = (optionId: string): DocumentOwner => ({
  ownerType: "vendor_assignment",
  ownerId: optionId,
});

/**
 * Writes down what one of the family said of a vendor on a call or in a message (AC-08.4, P-9, D-330): whose answer
 * it is and who wrote it down are both kept, with a note of how it came or the message itself.
 */
@Injectable()
export class VendorAnswersOnBehalf {
  constructor(
    private readonly records: WeddingRecords,
    private readonly options: VendorOptionsRepository,
    private readonly answers: VendorAnswers,
    private readonly approvers: WeddingApprovers,
    private readonly documents: DocumentsService,
    private readonly reads: VendorOptionsReads,
  ) {}

  async record(
    principal: Principal,
    access: Access,
    at: OptionAt,
    request: VendorDecisionOnBehalfRequest,
  ): Promise<VendorOptionItem> {
    const { decision, comment, decidedBy } = request;
    const evidenceDocumentId = request.evidenceDocumentId ?? null;
    await this.records.require(principal, access, at.projectId);
    await this.assertNamed(at, decidedBy, evidenceDocumentId);
    const recordedBy = staffId(principal);
    await this.answers.give(principal, at, {
      decision,
      comment,
      decidedBy,
      recordedBy,
      evidenceDocumentId,
    });
    return this.reads.one(principal, at);
  }

  /** Keeps the message that shows an answer, to name when it is written down. */
  async addEvidence(
    principal: Principal,
    access: Access,
    at: OptionAt,
    bytes: Buffer,
  ): Promise<VendorDecisionEvidence> {
    await this.records.requireOpen(principal, access, at.projectId);
    const { id, project, projectId, status, presentedAt } = await this.require(at);
    if (presentedAt === null || vendorDecisionsFrom(status).length === 0) {
      throw errors.conflict("This vendor isn’t waiting for an answer");
    }
    const document = await this.documents.store(
      {
        owner: evidenceOwner(id),
        accountId: project.accountId,
        projectId,
        documentType: "other",
        title: "What the family said of a vendor",
        bytes,
        previousVersionId: null,
      },
      staffId(principal),
      async () => undefined, // The answer that names it points at it.
    );
    return { documentId: document.id };
  }

  /** A 15-minute link to a message kept with this option; the team's alone. */
  async evidenceLink(
    principal: Principal,
    access: Access,
    at: OptionAt,
    documentId: string,
  ): Promise<DocumentLinkView> {
    await this.records.require(principal, access, at.projectId);
    const { id } = await this.require(at);
    return this.documents.mintLink(documentId, evidenceOwner(id), staffId(principal));
  }

  private async require({ projectId, optionId }: OptionAt): Promise<VendorOptionRow> {
    const row = await this.options.find(projectId, optionId);
    if (!row) throw errors.notFound();
    return row;
  }

  /** The person answered for approves for this wedding, and the file is one kept with this option. */
  private async assertNamed(
    { projectId, optionId }: OptionAt,
    decidedBy: string,
    evidenceDocumentId: string | null,
  ): Promise<void> {
    const approvers = await this.approvers.of([projectId]);
    if (!approvers.some(({ userId }) => userId === decidedBy)) {
      const message = "Choose someone who can approve for this wedding";
      throw errors.validation([{ path: "decidedBy", message }]);
    }
    if (evidenceDocumentId === null) return;
    if (await this.documents.belongs(evidenceDocumentId, evidenceOwner(optionId))) return;
    const message = "Attach the file to this vendor first";
    throw errors.validation([{ path: "evidenceDocumentId", message }]);
  }
}
