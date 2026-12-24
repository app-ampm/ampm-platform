import { Injectable } from "@nestjs/common";
import {
  errors,
  type VendorContact,
  type VendorNotes,
  type VendorOptionItem,
  type VendorWedding,
  type VendorWeddingQuery,
  type WeddingVendors,
} from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../../common/request-context.js";
import { recordScope } from "../../../db/scoping.js";
import { toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { WeddingApprovers } from "../../../policy/wedding-approvers.js";
import { CommentsRepository } from "../../comments/comments.repository.js";
import { MediaService } from "../../media/media.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { VENDOR_ASSIGNMENTS, vendorAudienceOf } from "../vendor-audience.js";
import { VendorPrivate } from "../vendor-private.service.js";
import { VendorsRepository } from "../vendors.repository.js";
import { inVendorConversations } from "./vendor-conversations.service.js";
import { VendorOptionDaysReads } from "./vendor-option-days.service.js";
import { VendorOptionsRepository, type VendorOptionRow } from "./vendor-options.repository.js";
import { toVendorOption, toVendorWedding } from "./vendor-options.view.js";

/** One option of one wedding. */
export interface OptionAt {
  readonly projectId: string;
  readonly optionId: string;
}

/**
 * A wedding's vendors as the team reads them (TW-38, D-330), and a vendor's weddings on its own page (TW-61). Whom to
 * ring, and what the team thinks of a vendor, are read here one vendor at a time by who may read them on this
 * wedding only (permission-matrix §5.8), while the vendor is still the wedding's.
 */
@Injectable()
export class VendorOptionsReads {
  constructor(
    private readonly records: WeddingRecords,
    private readonly options: VendorOptionsRepository,
    private readonly days: VendorOptionDaysReads,
    private readonly vendors: VendorsRepository,
    private readonly parts: VendorPrivate,
    private readonly media: MediaService,
    private readonly approvers: WeddingApprovers,
    private readonly comments: CommentsRepository,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingVendors> {
    await this.records.require(principal, access, projectId);
    const [items, approvers] = await Promise.all([
      this.options.list(projectId).then((rows) => this.views(principal, rows)),
      this.whoAnswers(principal, projectId),
    ]);
    return { items, approvers };
  }

  /** These of the wedding's, in the list's own order. */
  async some(
    principal: Principal,
    projectId: string,
    ids: readonly string[],
  ): Promise<VendorOptionItem[]> {
    return this.views(principal, await this.options.named(projectId, ids));
  }

  async one(principal: Principal, { projectId, optionId }: OptionAt): Promise<VendorOptionItem> {
    const [option] = await this.some(principal, projectId, [optionId]);
    if (!option) throw errors.notFound();
    return option;
  }

  async contact(principal: Principal, access: Access, at: OptionAt): Promise<VendorContact> {
    return this.parts.contact(await this.vendorOn(principal, access, at));
  }

  async notes(principal: Principal, access: Access, at: OptionAt): Promise<VendorNotes> {
    return this.parts.notes(await this.vendorOn(principal, access, at));
  }

  /** The weddings a vendor was offered for: every one, or the reader's own. */
  async weddingsOf(
    principal: Principal,
    access: Access,
    vendorId: string,
    query: VendorWeddingQuery,
  ): Promise<{ items: VendorWedding[]; nextCursor: string | null }> {
    if (!(await this.vendors.exists(vendorId))) throw errors.notFound();
    const scope = recordScope(principal, access.scope);
    const { rows, nextCursor } = await this.options.ofVendor(vendorId, scope, query);
    return { items: rows.map(toVendorWedding), nextCursor };
  }

  /** Whose answer can be written down, for whoever may write one: the family's people are no list of theirs. */
  private async whoAnswers(
    principal: Principal,
    projectId: string,
  ): Promise<WeddingVendors["approvers"]> {
    const writes = `${VENDOR_ASSIGNMENTS}.update`;
    if (!can(toPolicyPrincipal(principal), writes, { projectId })) return [];
    const people = await this.approvers.of([projectId]);
    return people.map(({ userId, name }) => ({ id: userId, name }));
  }

  /** The vendor of an option the wedding has not let go: once it has, nobody rings them about this wedding. */
  private async vendorOn(
    principal: Principal,
    access: Access,
    { projectId, optionId }: OptionAt,
  ): Promise<string> {
    await this.records.require(principal, access, projectId);
    const row = await this.options.find(projectId, optionId);
    if (!row || row.status === "declined" || row.status === "cancelled") throw errors.notFound();
    return row.vendorId;
  }

  private async views(
    principal: Principal,
    rows: readonly VendorOptionRow[],
  ): Promise<VendorOptionItem[]> {
    const { availability } = vendorAudienceOf(principal);
    const [covers, days, waiting] = await Promise.all([
      this.media.clientCovers(
        "vendor",
        rows.map(({ vendorId }) => vendorId),
        "client",
      ),
      availability ? this.days.of(rows) : null,
      this.awaitingReply(principal, rows),
    ]);
    return rows.map((row) =>
      toVendorOption(row, {
        coverUrl: covers.get(row.vendorId) ?? null,
        days: days?.get(row.id),
        isAwaitingReply: waiting.has(row.id),
      }),
    );
  }

  /** Those of these the family wrote about last, for who reads what it writes; none for every other reader. */
  private awaitingReply(
    principal: Principal,
    rows: readonly VendorOptionRow[],
  ): Promise<ReadonlySet<string>> {
    const read = rows.filter(({ projectId }) =>
      inVendorConversations(principal, projectId, "read"),
    );
    return this.comments.clientWroteLast(
      "vendor_assignment",
      read.map(({ id }) => id),
    );
  }
}
