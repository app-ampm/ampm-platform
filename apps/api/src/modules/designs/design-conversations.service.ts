import { Injectable } from "@nestjs/common";
import {
  errors,
  type DesignComment,
  type DesignCommentCreate,
  type DesignCommentListQuery,
  type DesignCommentPage,
} from "@ampm/core";
import { decide, decideReach, lastSeenVersionOf, isVersionSeen } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { ClientWeddingGate } from "../../policy/client-wedding-gate.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { CommentsRepository } from "../comments/comments.repository.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { versionIn } from "../shown-versions/version.types.js";
import { toDesignComment, unansweredIn } from "./design-comments.view.js";
import { REPLIES, SHOWN_DESIGNS, threadOf } from "./design-keys.js";
import { DesignNotices } from "./design-notices.js";
import {
  assertInUse,
  DesignWrites,
  type HeldDesign,
  type VersionAt,
} from "./design-writes.service.js";
import { DesignsRepository, type DesignRow } from "./designs.repository.js";

const NOT_SHOWN = "The family hasn’t been shown this version yet";
/** Once there is a newer version, or AMPM took one back, what was said of it is a record. */
const OVER = "This version isn’t the one being talked about any more";

/**
 * Whether this member of staff reads, or writes, what the family and AMPM say about the designs of a wedding.
 *
 * @example
 * inDesignConversations(principal, projectId, "read"); // false for a Vendor Coordinator
 */
export function inDesignConversations(
  principal: Principal,
  projectId: string,
  action: "read" | "create",
): boolean {
  const subjects = ["design"] as const;
  return decide(toPolicyPrincipal(principal), `${REPLIES}.${action}`, { projectId, subjects })
    .allowed;
}

/**
 * What a family and AMPM say to each other about a version of a design (CP-29, TW-40, AC-09.5, D-337): comments on all
 * of it or on a place in one of its pictures, and the replies under them. Each version has its own, for a pin means
 * nothing on another picture, and only the newest the family was shown is still talked about. The team's own notes are
 * `DesignNotes`: neither service can answer with the other's.
 */
@Injectable()
export class DesignConversations {
  constructor(
    private readonly prisma: PrismaService,
    private readonly comments: CommentsRepository,
    private readonly designs: DesignsRepository,
    private readonly writes: DesignWrites,
    private readonly pictures: RecordPictures,
    private readonly weddings: ClientWeddingsService,
    private readonly records: WeddingRecords,
    private readonly gate: ClientWeddingGate,
    private readonly notices: DesignNotices,
  ) {}

  async listOwn(
    principal: Principal,
    at: VersionAt,
    query: DesignCommentListQuery,
  ): Promise<DesignCommentPage> {
    await this.shownToThem(principal, at);
    return this.page(at.versionId, query, principal.type === "demo");
  }

  /** Any of the family writes, whether or not their yes counts. */
  async addOwn(
    principal: Principal,
    at: VersionAt,
    said: DesignCommentCreate,
  ): Promise<DesignComment> {
    await this.shownToThem(principal, at);
    const mayComment = decideReach("client", SHOWN_DESIGNS, "create", { subjects: ["comment"] });
    if (principal.type !== "client" || !mayComment.allowed) throw errors.notFound();
    await this.gate.assertWritable(principal, "wedding_workspace", at.projectId);
    const { userId } = principal;
    const { design, comment } = await this.prisma.$transaction(async (tx) => {
      const held = await this.writes.hold(at, tx);
      if (!held.design.clientVisible) throw errors.notFound();
      return this.write(held, at.versionId, userId, said);
    });
    await this.notices.familyWrote(design, at.versionId);
    return comment;
  }

  async listStaff(
    principal: Principal,
    access: Access,
    at: VersionAt,
    query: DesignCommentListQuery,
  ): Promise<DesignCommentPage> {
    await this.records.require(principal, access, at.projectId);
    this.assertIn(principal, at.projectId, "read");
    const { projectId, designId: id } = at;
    const design = await this.designs.find({ id, projectId });
    if (!design) throw errors.notFound();
    return this.page(versionIn(design.versions, at.versionId).id, query);
  }

  async addStaff(
    principal: Principal,
    access: Access,
    at: VersionAt,
    said: DesignCommentCreate,
  ): Promise<DesignComment> {
    await this.records.require(principal, access, at.projectId);
    this.assertIn(principal, at.projectId, "create");
    const { design, comment } = await this.writes.on(principal, access, at, (held) =>
      this.write(held, at.versionId, staffId(principal), said),
    );
    await this.notices.teamWrote(design, at.versionId);
    return comment;
  }

  /**
   * How many of the family's comments wait for AMPM on each of these designs of one wedding, by the design; none for a
   * reader who may not read them.
   */
  async unanswered(
    principal: Principal,
    projectId: string,
    designs: readonly DesignRow[],
  ): Promise<ReadonlyMap<string, number>> {
    if (!inDesignConversations(principal, projectId, "read")) return new Map();
    const talked = designs.flatMap(({ id, versions }) => {
      const version = lastSeenVersionOf(versions);
      return version ? [{ id, versionId: version.id }] : [];
    });
    const lines = await this.comments.lines(
      "design_version",
      talked.map(({ versionId }) => versionId),
    );
    return new Map(talked.map(({ id, versionId }) => [id, unansweredIn(versionId, lines)]));
  }

  private assertIn(principal: Principal, projectId: string, action: "read" | "create"): void {
    if (!inDesignConversations(principal, projectId, action)) throw errors.notFound();
  }

  /** The 404 of one that is not there, unless their own family was shown this version and can still look at it. */
  private async shownToThem(principal: Principal, at: VersionAt): Promise<void> {
    const { projectId, designId: id } = at;
    await this.weddings.requireOwn(principal, projectId);
    const design = await this.designs.find({ id, projectId, clientVisible: true });
    if (!design || !isVersionSeen(versionIn(design.versions, at.versionId)))
      throw errors.notFound();
  }

  private async page(
    versionId: string,
    query: DesignCommentListQuery,
    isSample = false,
  ): Promise<DesignCommentPage> {
    const { rows, nextCursor } = await this.comments.page(threadOf(versionId), query, false);
    return { items: rows.map((row) => toDesignComment(row, isSample)), nextCursor };
  }

  /** Writes it on the version, which is held: one that a newer took the place of meanwhile takes no more. */
  private async write(
    { design, tx }: HeldDesign,
    versionId: string,
    authorUserId: string,
    { body, pin, replyTo }: DesignCommentCreate,
  ): Promise<{ readonly design: DesignRow; readonly comment: DesignComment }> {
    assertInUse(design);
    const { id, status } = versionIn(design.versions, versionId);
    if (status === "draft") throw errors.conflict(NOT_SHOWN);
    if (lastSeenVersionOf(design.versions)?.id !== id) throw errors.conflict(OVER);
    if (pin) await this.assertPicture(id, pin.pictureId);
    const subject = threadOf(id);
    const answered = replyTo === null ? null : await this.comments.find(subject, replyTo, tx);
    if (replyTo !== null && !answered) {
      const message = "The comment you’re answering isn’t there";
      throw errors.validation([{ path: "replyTo", message }]);
    }
    // A reply to a reply stands under the same comment: there is one level of them.
    const parentCommentId = answered && (answered.parentCommentId ?? answered.id);
    const line = { subject, authorUserId, body, isInternal: false };
    const row = await this.comments.create({ ...line, parentCommentId, annotation: pin }, tx);
    return { design, comment: toDesignComment(row) };
  }

  /** Its pictures were fixed as it was shown, so they are read outside the transaction. */
  private async assertPicture(versionId: string, pictureId: string): Promise<void> {
    const shown = await this.pictures.shown("design_version", [versionId], "client");
    if (shown.some(({ id }) => id === pictureId)) return;
    const message = "That picture isn’t one of this version’s";
    throw errors.validation([{ path: "pin.pictureId", message }]);
  }
}
