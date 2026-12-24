import { Injectable } from "@nestjs/common";
import type { ClientRequestMove } from "@ampm/core";

import { NoticeSender } from "../admin/notification/notice-sender.js";
import { CommentsRepository } from "../comments/comments.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { peopleOf, type RequestRow } from "./client-requests.repository.js";
import { requestSubject } from "./request-moves.js";
import { RequestTeam } from "./request-team.service.js";

const FAILURE = "client_requests.notice_failed";

/** What the family is told a move by; the others they see when they next look. */
const TOLD: Partial<Record<ClientRequestMove, string>> = {
  clarification_requested: "request.question",
  answered: "request.answered",
  accepted: "request.answered",
  rejected: "request.answered",
  implemented: "request.done",
};

/**
 * What each side hears of a request (slices 2d and 2e), sent after the change commits. Every notice opens the
 * request, and goes only to those who can; nobody hears of what they did themselves.
 */
@Injectable()
export class RequestNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly team: RequestTeam,
    private readonly comments: CommentsRepository,
  ) {}

  /** The family asked for something, or `actorId` of AMPM wrote it down for them. */
  sent(request: RequestRow, actorId: string): Promise<void> {
    return this.tellTeam("request.sent", request, () => this.handlers(request, actorId));
  }

  /** The family wrote back. */
  replied(request: RequestRow): Promise<void> {
    return this.tellTeam("request.replied", request, () => this.handlers(request));
  }

  /** The family doesn't need it any more. */
  withdrawn(request: RequestRow): Promise<void> {
    return this.tellTeam("request.withdrawn", request, () => this.handlers(request));
  }

  /** Somebody of the team was given it. */
  given(request: RequestRow, actorId: string): Promise<void> {
    const { assignedUserId } = request;
    const to = assignedUserId === null || assignedUserId === actorId ? [] : [assignedUserId];
    return this.tellTeam("request.given", request, () => Promise.resolve(to));
  }

  /** Somebody left the team a note: whoever has it hears, or runs the wedding, and those who wrote one before. */
  noted(request: RequestRow, actorId: string): Promise<void> {
    return this.tellTeam("request.note", request, async () => {
      const facts = peopleOf(request);
      const [handlers, authors] = await Promise.all([
        this.handlers(request),
        this.comments.authors(requestSubject(request.id), true),
      ]);
      const people = new Set([...handlers, ...(await this.team.openers(facts, authors))]);
      return [...people].filter((userId) => userId !== actorId);
    });
  }

  /** AMPM asked back, answered, or did it. A move the family is told nothing of can still carry words for them. */
  async moved(request: RequestRow, to: ClientRequestMove, hasWords: boolean): Promise<void> {
    const key = TOLD[to] ?? (hasWords ? "request.message" : undefined);
    if (key !== undefined) await this.tellFamily(key, request);
  }

  /** AMPM wrote to them, and the request stands where it did. */
  wrote(request: RequestRow): Promise<void> {
    return this.tellFamily("request.message", request);
  }

  /** AMPM wrote down something one of them asked for on a call. */
  writtenDown(request: RequestRow): Promise<void> {
    return this.tellFamily("request.written_down", request);
  }

  /** Whoever asked hears, and any of the family who wrote about it, while they are on the wedding. */
  private async tellFamily(key: string, request: RequestRow): Promise<void> {
    const subject = requestSubject(request.id);
    const who = async () => {
      const [family, authors] = await Promise.all([
        this.records.familyOf(request.projectId),
        this.comments.authors(subject),
      ]);
      const inIt = new Set([request.requestedByUserId, ...authors]);
      return family.map(({ id }) => id).filter((userId) => inIt.has(userId));
    };
    await this.sender.tell(who, key, subject, FAILURE);
  }

  private tellTeam(
    key: string,
    request: RequestRow,
    who: () => Promise<readonly string[]>,
  ): Promise<void> {
    return this.sender.tell(who, key, requestSubject(request.id), FAILURE);
  }

  /** Whoever has it, while they can still open it; else whoever runs the wedding, or its whole team. */
  private async handlers(request: RequestRow, actorId?: string): Promise<readonly string[]> {
    const facts = peopleOf(request);
    const { assigneeId } = facts;
    const holder = assigneeId === null ? [] : await this.team.openers(facts, [assigneeId]);
    const people = holder.length > 0 ? holder : await this.team.runners(facts);
    return people.filter((userId) => userId !== actorId);
  }
}
