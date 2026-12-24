import { Injectable } from "@nestjs/common";
import type {
  ClientRequestMessageListQuery,
  ClientRequestNote,
  ClientRequestNotePage,
} from "@ampm/core";

import { staffId, type Principal } from "../../policy/principal.types.js";
import { CommentsRepository } from "../comments/comments.repository.js";
import { toNote } from "./client-requests.view.js";
import { RequestAccess } from "./request-access.service.js";
import { requestSubject } from "./request-moves.js";
import { RequestNotices } from "./request-notices.js";

/**
 * What the team says among itself about a family's request (permission-matrix §5.9, "Comments, internal"),
 * between those who can open it. It is stored apart from the thread the family reads (`is_internal`), has routes
 * of its own, and goes on after the request is finished.
 */
@Injectable()
export class RequestNotes {
  constructor(
    private readonly access: RequestAccess,
    private readonly comments: CommentsRepository,
    private readonly notices: RequestNotices,
  ) {}

  async list(
    principal: Principal,
    id: string,
    query: ClientRequestMessageListQuery,
  ): Promise<ClientRequestNotePage> {
    await this.access.require(principal, id);
    const { rows, nextCursor } = await this.comments.page(requestSubject(id), query, true);
    return { items: rows.map(toNote), nextCursor };
  }

  async add(principal: Principal, id: string, body: string): Promise<ClientRequestNote> {
    const authorUserId = staffId(principal);
    const { row, note } = await this.access.change(principal, id, async (stored, tx) => {
      const line = { subject: requestSubject(id), authorUserId, body, isInternal: true };
      return { row: stored, note: await this.comments.create(line, tx) };
    });
    await this.notices.noted(row, authorUserId);
    return toNote(note);
  }
}
