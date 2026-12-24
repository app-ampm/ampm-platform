import { Injectable } from "@nestjs/common";
import {
  errors,
  type ClientRequestMessageListQuery,
  type ClientRequestNote,
  type ClientRequestNotePage,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { CommentsRepository, type CommentRow } from "../comments/comments.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { versionIn } from "../shown-versions/version.types.js";
import { threadOf } from "./design-keys.js";
import { DesignNotices } from "./design-notices.js";
import { DesignWrites, type VersionAt } from "./design-writes.service.js";
import { DesignsRepository } from "./designs.repository.js";

const toNote = ({ id, body, author, createdAt }: CommentRow): ClientRequestNote => ({
  id,
  body,
  author: { id: author.id, name: author.name },
  createdAt: createdAt.toISOString(),
});

/**
 * What the team says among itself about a version before and after the family sees it (permission-matrix §5.9,
 * "Comments, internal"). It is stored apart from what the family reads (`is_internal`) and has routes of its own.
 */
@Injectable()
export class DesignNotes {
  constructor(
    private readonly records: WeddingRecords,
    private readonly designs: DesignsRepository,
    private readonly writes: DesignWrites,
    private readonly comments: CommentsRepository,
    private readonly notices: DesignNotices,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    { projectId, designId, versionId }: VersionAt,
    query: ClientRequestMessageListQuery,
  ): Promise<ClientRequestNotePage> {
    await this.records.require(principal, access, projectId);
    const design = await this.designs.find({ id: designId, projectId });
    if (!design) throw errors.notFound();
    const { id } = versionIn(design.versions, versionId);
    const { rows, nextCursor } = await this.comments.page(threadOf(id), query, true);
    return { items: rows.map(toNote), nextCursor };
  }

  async add(
    principal: Principal,
    access: Access,
    at: VersionAt,
    body: string,
  ): Promise<ClientRequestNote> {
    const authorUserId = staffId(principal);
    const { design, note } = await this.writes.on(principal, access, at, async (held) => {
      const { id } = versionIn(held.design.versions, at.versionId);
      const line = { subject: threadOf(id), authorUserId, body, isInternal: true };
      return { design: held.design, note: await this.comments.create(line, held.tx) };
    });
    await this.notices.noted(design, at.versionId, authorUserId);
    return toNote(note);
  }
}
