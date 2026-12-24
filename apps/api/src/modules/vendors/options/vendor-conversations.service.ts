import { Injectable } from "@nestjs/common";
import {
  errors,
  type ProposalCommentListQuery,
  type ProposalCommentPage,
  type ProposalCommentView,
  type VendorAssignmentStatus,
} from "@ampm/core";
import { decide, decideReach } from "@ampm/policy";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { ClientWeddingGate } from "../../../policy/client-wedding-gate.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { CommentsRepository } from "../../comments/comments.repository.js";
import { toCommentView } from "../../comments/comments.view.js";
import { ClientWeddingsService } from "../../projects/client-weddings.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { conversationOf, VendorOptionNotices } from "./vendor-option-notices.js";
import type { OptionAt } from "./vendor-options-reads.service.js";
import { VendorOptionsRepository, type VendorOptionRow } from "./vendor-options.repository.js";

/** The staff row of what the family reads of a conversation (permission-matrix §5.9): the Vendor Coordinator's is
 * vendors' threads, on the weddings they are on. */
const STAFF_KEY = "creative.comments_client_visible_replies";
/** The client's row (§6): "R, comment" on the vendors they were sent (D-333). */
const CLIENT_ROW = "vendor_options_client_descriptions";
/** Once a vendor is off the wedding, what was said of it is a record. */
const OVER: readonly VendorAssignmentStatus[] = ["declined", "cancelled"];
const CLOSED = "This vendor is off the wedding, so nothing more is said about it here";

/**
 * Whether this member of staff reads, or writes, what the family and AMPM say about the vendors of a wedding.
 *
 * @example
 * inVendorConversations(principal, projectId, "read"); // false for a Vendor Coordinator on another wedding
 */
export function inVendorConversations(
  principal: Principal,
  projectId: string,
  action: "read" | "create",
): boolean {
  const subjects = ["vendor_proposal"] as const;
  return decide(toPolicyPrincipal(principal), `${STAFF_KEY}.${action}`, { projectId, subjects })
    .allowed;
}

/**
 * What a family and AMPM say to each other about one vendor of their wedding (CP-27, D-333), from the day it is sent
 * until it is off the wedding. There is one conversation for each vendor, not one for each version of its price, so
 * a new price does not hide what was said of the last. The team's own notes on a vendor are elsewhere.
 */
@Injectable()
export class VendorConversations {
  constructor(
    private readonly prisma: PrismaService,
    private readonly comments: CommentsRepository,
    private readonly options: VendorOptionsRepository,
    private readonly weddings: ClientWeddingsService,
    private readonly records: WeddingRecords,
    private readonly gate: ClientWeddingGate,
    private readonly notices: VendorOptionNotices,
  ) {}

  async listOwn(
    principal: Principal,
    at: OptionAt,
    query: ProposalCommentListQuery,
  ): Promise<ProposalCommentPage> {
    return this.page((await this.ownRow(principal, at)).id, query);
  }

  /** Either representative writes, whether or not their yes counts. */
  async addOwn(principal: Principal, at: OptionAt, body: string): Promise<ProposalCommentView> {
    const row = await this.ownRow(principal, at);
    if (
      principal.type !== "client" ||
      !decideReach("client", CLIENT_ROW, "create", { subjects: ["comment"] }).allowed
    ) {
      throw errors.notFound();
    }
    await this.gate.assertWritable(principal, "wedding_workspace", at.projectId);
    const view = await this.write(row, principal.userId, body);
    await this.notices.familyWrote(row);
    return view;
  }

  async listStaff(
    principal: Principal,
    access: Access,
    at: OptionAt,
    query: ProposalCommentListQuery,
  ): Promise<ProposalCommentPage> {
    return this.page((await this.staffRow(principal, access, at, "read")).id, query);
  }

  async addStaff(
    principal: Principal,
    access: Access,
    at: OptionAt,
    body: string,
  ): Promise<ProposalCommentView> {
    const row = await this.staffRow(principal, access, at, "create");
    await this.records.requireOpen(principal, access, at.projectId);
    const view = await this.write(row, staffId(principal), body);
    await this.notices.teamWrote(row);
    return view;
  }

  /** One of their wedding's vendors that they were sent. */
  private async ownRow(principal: Principal, at: OptionAt): Promise<VendorOptionRow> {
    await this.weddings.requireOwn(principal, at.projectId);
    return this.shown(at);
  }

  /** One the family was sent, for who may be in the conversation; anything missing is absence. */
  private async staffRow(
    principal: Principal,
    access: Access,
    at: OptionAt,
    action: "read" | "create",
  ): Promise<VendorOptionRow> {
    await this.records.require(principal, access, at.projectId);
    if (!inVendorConversations(principal, at.projectId, action)) throw errors.notFound();
    return this.shown(at);
  }

  private async shown({ projectId, optionId }: OptionAt): Promise<VendorOptionRow> {
    const row = await this.options.find(projectId, optionId);
    if (!row || row.presentedAt === null) throw errors.notFound();
    return row;
  }

  private async page(
    optionId: string,
    query: ProposalCommentListQuery,
  ): Promise<ProposalCommentPage> {
    const { rows, nextCursor } = await this.comments.page(conversationOf(optionId), query, false);
    return { items: rows.map(toCommentView), nextCursor };
  }

  private async write(
    { id, status }: VendorOptionRow,
    authorUserId: string,
    body: string,
  ): Promise<ProposalCommentView> {
    if (OVER.includes(status)) throw errors.conflict(CLOSED);
    const line = { subject: conversationOf(id), authorUserId, body, isInternal: false };
    return toCommentView(await this.prisma.$transaction((tx) => this.comments.create(line, tx)));
  }
}
