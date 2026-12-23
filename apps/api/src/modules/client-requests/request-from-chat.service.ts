import { Injectable } from "@nestjs/common";
import { errors, type ConversationRequest } from "@ampm/core";

import { withItsFunction } from "../../db/wedding-functions.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { familyWeddingsWhere } from "../../policy/wedding-state.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import type { RequestRow } from "./client-requests.repository.js";
import { RequestMaker, type AskedFor } from "./request-maker.service.js";
import { RequestNotices } from "./request-notices.js";
import { RequestQueueRepository } from "./request-queue.repository.js";
import { requestScope } from "./request-scope.js";

/** A request as a chat names it. */
export type NamedRequest = Omit<ConversationRequest, "messageId">;

/**
 * What live chat asks of this module (AC-37.2, D-321): to make a tracked request of a message a client sent,
 * and which of its requests a reader may open. The chat decides who may do it, which is whoever may change that
 * conversation, and holds the link to the message.
 */
@Injectable()
export class RequestFromChat {
  constructor(
    private readonly records: WeddingRecords,
    private readonly maker: RequestMaker,
    private readonly notices: RequestNotices,
    private readonly queue: RequestQueueRepository,
  ) {}

  /** Refuses a wedding whose family the writer of the message is not in: they could not follow it. */
  async assertInFamily(projectId: string, userId: string): Promise<void> {
    const family = await this.records.familyOf(projectId);
    if (family.some(({ id }) => id === userId)) return;
    throw errors.conflict(
      "Whoever wrote this isn’t on that wedding in the app, so they couldn’t follow it. Add them under People first.",
    );
  }

  /** Makes it, inside the transaction that ties it to the message. */
  make(asked: AskedFor, tx: Prisma.TransactionClient): Promise<RequestRow> {
    return withItsFunction(this.maker.make(asked, tx));
  }

  /** The team hears of it as of any other; the client reads it in the chat. */
  made(row: RequestRow, actorId: string): Promise<void> {
    return this.notices.sent(row, actorId);
  }

  /** Of these requests, those the reader may open. */
  async openable(principal: Principal, ids: readonly string[]): Promise<NamedRequest[]> {
    if (ids.length === 0) return [];
    const scope =
      principal.type === "client"
        ? { deletedAt: null, project: familyWeddingsWhere(principal.userId, new Date()) }
        : requestScope(principal);
    const rows = await this.queue.named(scope, ids);
    return rows.map(({ id, number, title, status }) => ({ id, number, title, status }));
  }
}
