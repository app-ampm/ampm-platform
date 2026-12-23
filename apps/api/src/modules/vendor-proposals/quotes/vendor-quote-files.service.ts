import { Injectable } from "@nestjs/common";
import { errors, type DocumentLinkView, type VendorQuote } from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import type { DocumentOwner } from "../../documents/documents.repository.js";
import { DocumentsService } from "../../documents/documents.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { VendorOptionsRepository } from "../../vendors/options/vendor-options.repository.js";
import { OptionWrites } from "../../vendors/options/option-writes.service.js";
import { assertUnused, VendorQuotes, type QuoteAt } from "./vendor-quotes.service.js";
import { VendorQuotesRepository, type VendorQuoteRow } from "./vendor-quotes.repository.js";

export const quoteOwner = ({ id }: Pick<VendorQuoteRow, "id">): DocumentOwner => ({
  ownerType: "vendor_quote",
  ownerId: id,
});

/**
 * What a vendor sent with its quote (TW-62, D-332): filed under the wedding alone and never under the client's
 * account, and opened through a 15-minute link by whoever reads quotes. Another file takes the last one's place as
 * the next version of it, until the family was shown a price built on the quote.
 */
@Injectable()
export class VendorQuoteFiles {
  constructor(
    private readonly service: VendorQuotes,
    private readonly quotes: VendorQuotesRepository,
    private readonly options: VendorOptionsRepository,
    private readonly writes: OptionWrites,
    private readonly records: WeddingRecords,
    private readonly documents: DocumentsService,
  ) {}

  async attach(
    principal: Principal,
    access: Access,
    at: QuoteAt,
    bytes: Buffer,
  ): Promise<VendorQuote> {
    const { projectId, quoteId } = at;
    await this.records.requireOpen(principal, access, projectId);
    const quote = await this.service.require(at);
    assertUnused(quote);
    const option = await this.options.find(projectId, quote.vendorAssignmentId);
    if (!option) throw errors.notFound();
    const actorId = staffId(principal);
    await this.documents.store(
      {
        owner: quoteOwner(quote),
        accountId: null,
        projectId,
        documentType: "other",
        title: `Quote ${quote.versionNumber} from ${option.vendor.name}`,
        bytes,
        previousVersionId: quote.documentId,
      },
      actorId,
      async ({ id: documentId }, tx) => {
        const held = await this.writes.hold({ projectId, optionId: option.id }, tx);
        const now = await this.quotes.find(projectId, quoteId, tx);
        if (!now) throw errors.notFound();
        assertUnused(now);
        if (now.documentId !== quote.documentId) {
          throw errors.conflict("Somebody attached another file a moment ago. Look again");
        }
        await this.quotes.update(quoteId, { documentId }, actorId, tx);
        const before = { documentId: quote.documentId };
        const after = { documentId };
        await this.service.record(held, { action: "update", entityId: quoteId, before, after });
      },
    );
    return this.service.one(at);
  }

  async link(principal: Principal, access: Access, at: QuoteAt): Promise<DocumentLinkView> {
    await this.records.require(principal, access, at.projectId);
    const quote = await this.service.require(at);
    if (quote.documentId === null) throw errors.notFound("This quote has no file yet");
    return this.documents.mintLink(quote.documentId, quoteOwner(quote), staffId(principal));
  }
}
