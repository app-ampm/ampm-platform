import { Injectable } from "@nestjs/common";
import {
  errors,
  type HotelProposalStatus,
  type ProposalCommentListQuery,
  type ProposalCommentPage,
  type ProposalCommentView,
} from "@ampm/core";
import { decide, decideReach } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { type Principal, staffId, toPolicyPrincipal } from "../../policy/principal.types.js";
import {
  type CommentRow,
  type CommentSubject,
  CommentsRepository,
} from "../comments/comments.repository.js";
import { EnquiriesRepository, type EnquiryRow } from "./enquiries.repository.js";
import { EnquiryNotices } from "./enquiry-notices.js";
import { proposalScope } from "./proposals.helpers.js";
import { ProposalsClientService } from "./proposals-client.service.js";
import { type ProposalRow, ProposalsRepository } from "./proposals.repository.js";

/** The staff row of client-visible comments (permission-matrix §5.9): Hotel's grant is hotel threads. */
const STAFF_KEY = "creative.comments_client_visible_replies";
/** The client's row (§6): "R, comment, A" on hotel proposals (D-228). */
const CLIENT_ROW = "hotel_proposals_client_amounts";
/** A thread takes new comments while the proposal is open for the client; after that it is a record. */
const OPEN_STATUSES: readonly HotelProposalStatus[] = ["shared", "revision_requested"];

const subjectOf = (proposalId: string): CommentSubject => ({
  entityType: "hotel_proposal",
  entityId: proposalId,
});

/**
 * The comment thread on a hotel proposal (CP-10, W5 slice 5d, D-228): the client and AMPM talk about one
 * version. Every comment is client-visible; the team's private notes stay on the enquiry. The client
 * reaches a thread through their own shared proposal (the matrix's "comment" on the proposal row); staff
 * through the proposal in their scope and the client-visible-replies row, which limits Hotel to hotel
 * threads and a planner to their weddings. Anyone it refuses gets the 404 of a proposal that is not
 * there. A comment is its own append-only record; each one tells the other side in the app.
 */
@Injectable()
export class ProposalCommentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly comments: CommentsRepository,
    private readonly proposals: ProposalsRepository,
    private readonly enquiries: EnquiriesRepository,
    private readonly clientProposals: ProposalsClientService,
    private readonly notices: EnquiryNotices,
  ) {}

  async listOwn(
    principal: Principal,
    proposalId: string,
    query: ProposalCommentListQuery,
  ): Promise<ProposalCommentPage> {
    const { row } = await this.clientProposals.ownShared(principal, proposalId, false);
    return this.page(row.id, query);
  }

  async addOwn(
    principal: Principal,
    proposalId: string,
    body: string,
  ): Promise<ProposalCommentView> {
    const own = await this.clientProposals.ownShared(principal, proposalId, true);
    const allowed =
      principal.type === "client" &&
      decideReach("client", CLIENT_ROW, "create", { subjects: ["comment"] }).allowed;
    if (!allowed) throw errors.notFound();
    requireOpen(own.row);
    const view = await this.write(own.row.id, own.userId, body);
    await this.notices.commented(own.enquiry.id, own.enquiry.assignedUserId);
    return view;
  }

  async listStaff(
    principal: Principal,
    access: Access,
    proposalId: string,
    query: ProposalCommentListQuery,
  ): Promise<ProposalCommentPage> {
    const { row } = await this.staffThread(principal, access, proposalId, "read");
    return this.page(row.id, query);
  }

  async addStaff(
    principal: Principal,
    access: Access,
    proposalId: string,
    body: string,
  ): Promise<ProposalCommentView> {
    const { row, enquiry } = await this.staffThread(principal, access, proposalId, "create");
    requireOpen(row);
    const view = await this.write(row.id, staffId(principal), body);
    await this.notices.answered(enquiry.accountId, row.id);
    return view;
  }

  /** The proposal in the caller's scope, and the comment grant on it; either missing is absence. */
  private async staffThread(
    principal: Principal,
    access: Access,
    proposalId: string,
    action: "read" | "create",
  ): Promise<{ row: ProposalRow; enquiry: EnquiryRow }> {
    const row = await this.proposals.findByIdInScope(proposalId, proposalScope(principal, access));
    const enquiry = row ? await this.enquiries.findById(row.enquiryId) : null;
    if (!row || !enquiry) throw errors.notFound();
    const decision = decide(toPolicyPrincipal(principal), `${STAFF_KEY}.${action}`, {
      projectId: enquiry.projectId ?? undefined,
      subjects: ["hotel"],
    });
    if (!decision.allowed) throw errors.notFound();
    return { row, enquiry };
  }

  private async page(
    proposalId: string,
    query: ProposalCommentListQuery,
  ): Promise<ProposalCommentPage> {
    const { rows, nextCursor } = await this.comments.page(subjectOf(proposalId), query, false);
    return { items: rows.map(toCommentView), nextCursor };
  }

  private async write(
    proposalId: string,
    authorUserId: string,
    body: string,
  ): Promise<ProposalCommentView> {
    const row = await this.prisma.$transaction((tx) =>
      this.comments.create(
        { subject: subjectOf(proposalId), authorUserId, body, isInternal: false },
        tx,
      ),
    );
    return toCommentView(row);
  }
}

/** Accepted, declined and superseded versions keep their thread as a record: no new comments. */
function requireOpen(row: ProposalRow): void {
  if (!OPEN_STATUSES.includes(row.status)) {
    throw errors.conflict(`A ${row.status} proposal's comments are closed`);
  }
}

/** A comment as both sides see it: who wrote it is a name and a side, never their user id. */
export function toCommentView(row: CommentRow): ProposalCommentView {
  return {
    id: row.id,
    body: row.body,
    author: { name: row.author.name, side: row.author.userType === "staff" ? "ampm" : "client" },
    createdAt: row.createdAt.toISOString(),
  };
}
