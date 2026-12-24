import { Injectable } from "@nestjs/common";

import type { Principal } from "../../policy/principal.types.js";
import { ContractPapers } from "../budget/contracts/contract-papers.service.js";
import { DocumentReads } from "../documents/document-reads.service.js";
import type { DocumentRow } from "../documents/documents.repository.js";
import type { WeddingPaper, WeddingPaperSource } from "../documents/wedding-papers.js";
import { VendorPapers } from "../vendor-proposals/vendor-papers.service.js";
import { InvoicePapers } from "../wedding-payments/invoice-papers.service.js";

/** The file of a record, with the document it is. */
export interface FiledPaper extends WeddingPaper {
  readonly document: DocumentRow;
}

/**
 * The files that hang on a wedding's records (D-339): each module that keeps some says which of them this reader may
 * open, by its own rules, and nothing here widens that (AC-20.5).
 */
@Injectable()
export class WeddingPapers {
  private readonly sources: readonly WeddingPaperSource[];

  constructor(
    contracts: ContractPapers,
    invoices: InvoicePapers,
    vendors: VendorPapers,
    private readonly reads: DocumentReads,
  ) {
    this.sources = [contracts, invoices, vendors];
  }

  async forTeam(principal: Principal, projectId: string): Promise<FiledPaper[]> {
    return this.filed(this.sources.map((source) => source.forTeam(principal, projectId)));
  }

  async forFamily(projectId: string): Promise<FiledPaper[]> {
    return this.filed(this.sources.map((source) => source.forFamily(projectId)));
  }

  private async filed(asked: readonly Promise<readonly WeddingPaper[]>[]): Promise<FiledPaper[]> {
    const papers = (await Promise.all(asked)).flat();
    const documents = await this.reads.byId(papers.map(({ documentId }) => documentId));
    return papers.flatMap((paper) => {
      const document = documents.get(paper.documentId);
      return document ? [{ ...paper, document }] : [];
    });
  }
}
