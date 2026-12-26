import { Injectable } from "@nestjs/common";
import { documentTypeLabel, indiaDate, type DocumentLinkView } from "@ampm/core";

import { DocumentsService } from "../../documents/documents.service.js";
import { toFamilyMilestones } from "../family-payments.view.js";
import { PaymentReads } from "../payment-reads.service.js";
import { closingContent } from "./closing-content.js";
import { renderClosing } from "./render-closing.js";

const DOCUMENT_TYPE = "closing_statement";

/** The wedding a statement is about, as its family knows it. */
export interface StatementWedding {
  readonly id: string;
  readonly name: string;
  readonly code: string;
}

/**
 * A family's closing statement as a PDF (TW-84, D-426): what it was asked for and what it paid, made when somebody opens it
 * and kept with the wedding's documents. Whoever asks has shown that it may be opened, by the family or by the team that
 * looks at what the family gets.
 */
@Injectable()
export class ClosingStatements {
  constructor(
    private readonly payments: PaymentReads,
    private readonly documents: DocumentsService,
  ) {}

  /** A link to it as things stand now; the last one again when nothing in it has changed. */
  async link(
    { id, name, code }: StatementWedding,
    readerId: string,
    now: Date = new Date(),
  ): Promise<DocumentLinkView> {
    const milestones = toFamilyMilestones(await this.payments.rows(id));
    const content = closingContent({ wedding: name, reference: code, milestones }, now);
    const owner = { ownerType: "wedding_project", ownerId: id } as const;
    const document = await this.documents.keepLatest(
      {
        owner,
        accountId: null,
        projectId: id,
        documentType: DOCUMENT_TYPE,
        title: documentTypeLabel(DOCUMENT_TYPE),
        bytes: await renderClosing(content, indiaDate(now)),
      },
      readerId,
    );
    return this.documents.mintLink(document.id, owner, readerId);
  }
}
