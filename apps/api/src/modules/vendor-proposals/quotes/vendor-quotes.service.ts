import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  QUOTE_DAYS_REFUSAL,
  type VendorQuote,
  type VendorQuoteCreateRequest,
  type VendorQuoteList,
  type VendorQuoteUpdateRequest,
  type VendorWeddingQuotePage,
  type VendorWeddingQuoteQuery,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { recordScope } from "../../../db/scoping.js";
import { AuditService, type AuditInput } from "../../../policy/audit.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { VendorsRepository } from "../../vendors/vendors.repository.js";
import {
  assertOnWedding,
  OptionWrites,
  type HeldOption,
} from "../../vendors/options/option-writes.service.js";
import { VendorProposalsRepository } from "../vendor-proposals.repository.js";
import { VendorQuotesRepository, type VendorQuoteRow } from "./vendor-quotes.repository.js";
import { asSent, quoteImage, toQuoteData, toQuotes, toWeddingQuote } from "./vendor-quotes.view.js";

/** One quote of one wedding. */
export interface QuoteAt {
  readonly projectId: string;
  readonly quoteId: string;
}

const USED =
  "The family was shown a price built on this quote, so it stays as it is. Add their new one instead.";

/** Refuses a change to a quote the family's price was built on. */
export function assertUnused({ proposals }: Pick<VendorQuoteRow, "proposals">): void {
  if (proposals.length > 0) throw errors.conflict(USED);
}

/** A quote that came is one from a day that has been. */
function assertReceived(receivedOn: string): void {
  if (receivedOn <= indiaDay(new Date())) return;
  throw errors.validation([{ path: "receivedOn", message: "That day hasn’t come yet" }]);
}

/**
 * What vendors ask AMPM for their work on a wedding (TW-62, D-332). RESTRICTED-FINANCE: for the vendor team, Finance,
 * the Super Admin and the wedding's Project Manager, and never for a client. A new quote is the next version of the
 * vendor's last; one the family's price was built on is never changed.
 */
@Injectable()
export class VendorQuotes {
  constructor(
    private readonly records: WeddingRecords,
    private readonly vendors: VendorsRepository,
    private readonly writes: OptionWrites,
    private readonly quotes: VendorQuotesRepository,
    private readonly proposals: VendorProposalsRepository,
    private readonly audit: AuditService,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<VendorQuoteList> {
    await this.records.require(principal, access, projectId);
    return { items: toQuotes(await this.quotes.list({ projectId }), new Date()) };
  }

  /** What one vendor asked across AMPM's weddings: every one, or the reader's own. */
  async ofVendor(
    principal: Principal,
    access: Access,
    vendorId: string,
    query: VendorWeddingQuoteQuery,
  ): Promise<VendorWeddingQuotePage> {
    if (!(await this.vendors.exists(vendorId))) throw errors.notFound();
    const scope = recordScope(principal, access.scope);
    const { rows, nextCursor } = await this.quotes.ofVendor(vendorId, scope, query);
    return { items: rows.map(toWeddingQuote), nextCursor };
  }

  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    { optionId, ...said }: VendorQuoteCreateRequest,
  ): Promise<VendorQuote> {
    assertReceived(said.receivedOn);
    const id = await this.writes.on(principal, access, { projectId, optionId }, async (held) => {
      assertOnWedding(held.option);
      const at = { projectId, vendorAssignmentId: optionId };
      const quote = await this.quotes.create(at, toQuoteData(said), staffId(principal), held.tx);
      const after = { ...at, ...quoteImage(said), versionNumber: quote.versionNumber };
      await this.record(held, { action: "create", entityId: quote.id, after });
      return quote.id;
    });
    return this.one({ projectId, quoteId: id });
  }

  async update(
    principal: Principal,
    access: Access,
    at: QuoteAt,
    request: VendorQuoteUpdateRequest,
  ): Promise<VendorQuote> {
    if (request.receivedOn !== undefined) assertReceived(request.receivedOn);
    await this.onQuote(principal, access, at, async (held, row) => {
      const before = asSent(row);
      const after = { ...before, ...request };
      if (after.validUntil !== null && after.validUntil < after.receivedOn) {
        throw errors.validation([{ path: "validUntil", message: QUOTE_DAYS_REFUSAL }]);
      }
      await this.quotes.update(row.id, toQuoteData(after), staffId(principal), held.tx);
      const images = { before: quoteImage(before), after: quoteImage(after) };
      await this.record(held, { action: "update", entityId: row.id, ...images });
    });
    return this.one(at);
  }

  /** Takes off one written down by mistake; a draft proposal built on it keeps its own figures. Those left. */
  async remove(principal: Principal, access: Access, at: QuoteAt): Promise<VendorQuoteList> {
    await this.onQuote(principal, access, at, async (held, row) => {
      const actorId = staffId(principal);
      await this.proposals.forgetQuote(row.id, actorId, held.tx);
      await this.quotes.update(row.id, { deletedAt: new Date() }, actorId, held.tx);
      const before = quoteImage(asSent(row));
      await this.record(held, { action: "delete", entityId: row.id, before });
    });
    return this.list(principal, access, at.projectId);
  }

  async one({ projectId, quoteId }: QuoteAt): Promise<VendorQuote> {
    const { vendorAssignmentId } = await this.require({ projectId, quoteId });
    const all = toQuotes(await this.quotes.list({ projectId, vendorAssignmentId }), new Date());
    const quote = all.find(({ id }) => id === quoteId);
    if (!quote) throw errors.notFound();
    return quote;
  }

  async require({ projectId, quoteId }: QuoteAt): Promise<VendorQuoteRow> {
    const row = await this.quotes.find(projectId, quoteId);
    if (!row) throw errors.notFound();
    return row;
  }

  /** A quote that can still be changed, as it stands once its vendor is held. */
  private async onQuote(
    principal: Principal,
    access: Access,
    at: QuoteAt,
    change: (held: HeldOption, row: VendorQuoteRow) => Promise<void>,
  ): Promise<void> {
    await this.records.require(principal, access, at.projectId);
    const { vendorAssignmentId: optionId } = await this.require(at);
    await this.writes.on(principal, access, { projectId: at.projectId, optionId }, async (held) => {
      const row = await this.quotes.find(at.projectId, at.quoteId, held.tx);
      if (!row) throw errors.notFound();
      assertUnused(row);
      await change(held, row);
    });
  }

  /** Every change of what a vendor asks is audited (permission-matrix §9). */
  async record(
    { projectId, tx }: HeldOption,
    event: Omit<AuditInput, "entityType" | "projectId">,
  ): Promise<void> {
    await this.audit.record({ entityType: "vendor_quote", projectId, ...event }, tx);
  }
}
