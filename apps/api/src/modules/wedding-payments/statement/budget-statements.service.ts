import { Injectable } from "@nestjs/common";
import { documentTypeLabel, errors, indiaDate, type DocumentLinkView } from "@ampm/core";

import type { Principal } from "../../../policy/principal.types.js";
import { ClientBudgetService } from "../../budget/client-budget.service.js";
import { DocumentsService } from "../../documents/documents.service.js";
import { ClientWeddingsService } from "../../projects/client-weddings.service.js";
import { FamilyPaymentsService } from "../family-payments.service.js";
import { renderStatement } from "./render-statement.js";
import { statementContent } from "./statement-content.js";

const DOCUMENT_TYPE = "budget_statement";

/**
 * The family's budget as a PDF they keep (CP-24, D-326): what they see on their own page and what they paid, made
 * when they ask for it and kept with the wedding's documents, so AMPM can show later what they were given. It
 * reads through the family's own services, never the tables, so a cost of AMPM's has no way in (AC-36.1).
 */
@Injectable()
export class BudgetStatements {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly budget: ClientBudgetService,
    private readonly payments: FamilyPaymentsService,
    private readonly documents: DocumentsService,
  ) {}

  /** A link to the statement as things stand now; the last one again when nothing in it has changed. */
  async link(
    principal: Principal,
    projectId: string,
    now: Date = new Date(),
  ): Promise<DocumentLinkView> {
    if (principal.type !== "client") throw errors.notFound();
    const { name } = await this.weddings.requireOwn(principal, projectId);
    const [budget, payments] = await Promise.all([
      this.budget.read(principal, projectId),
      this.payments.list(principal, projectId),
    ]);
    const content = statementContent({ wedding: name, budget, payments }, now);
    const owner = { ownerType: "wedding_project", ownerId: projectId } as const;
    const document = await this.documents.keepLatest(
      {
        owner,
        accountId: null,
        projectId,
        documentType: DOCUMENT_TYPE,
        title: documentTypeLabel(DOCUMENT_TYPE),
        bytes: await renderStatement(content, indiaDate(now)),
      },
      principal.userId,
    );
    return this.documents.mintLink(document.id, owner, principal.userId);
  }
}
