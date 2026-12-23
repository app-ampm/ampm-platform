import { Injectable } from "@nestjs/common";
import type { ClientRequestMove } from "@ampm/core";

import { PrincipalService } from "../../policy/principal.service.js";
import { NoticeSender } from "../admin/notification/notice-sender.js";
import { CommentsRepository } from "../comments/comments.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { peopleOf, type RequestRow } from "./client-requests.repository.js";

const FAILURE = "client_requests.notice_failed";
const READ = "creative.client_requests.read";

/** What the family is told a move by; the others they see when they next look. */
const TOLD: Partial<Record<ClientRequestMove, string>> = {
  clarification_requested: "request.question",
  answered: "request.answered",
  accepted: "request.answered",
  rejected: "request.answered",
  implemented: "request.done",
};

/**
 * What each side hears of a request (slice 2d), sent after the change commits. The family's notices open the
 * request. The team's open its wedding until their own page for requests is built (slice 2e).
 */
@Injectable()
export class RequestNotices {
  constructor(
    private readonly sender: NoticeSender,
    private readonly records: WeddingRecords,
    private readonly principals: PrincipalService,
    private readonly comments: CommentsRepository,
  ) {}

  /** The family asked for something. */
  sent(request: RequestRow): Promise<void> {
    return this.tellTeam("request.sent", request);
  }

  /** The family wrote back. */
  replied(request: RequestRow): Promise<void> {
    return this.tellTeam("request.replied", request);
  }

  /** The family doesn't need it any more. */
  withdrawn(request: RequestRow): Promise<void> {
    return this.tellTeam("request.withdrawn", request);
  }

  /** AMPM asked back, answered, or did it: whoever asked hears, and any of the family who wrote about it. */
  async moved(request: RequestRow, to: ClientRequestMove): Promise<void> {
    const key = TOLD[to];
    if (key === undefined) return;
    const who = async () => {
      const [family, authors] = await Promise.all([
        this.records.familyOf(request.projectId),
        this.comments.authors({ entityType: "client_request", entityId: request.id }),
      ]);
      const inIt = new Set([request.requestedByUserId, ...authors]);
      return family.filter((userId) => inIt.has(userId));
    };
    const subject = { entityType: "client_request", entityId: request.id };
    await this.sender.tell(who, key, subject, FAILURE);
  }

  private tellTeam(key: string, request: RequestRow): Promise<void> {
    const subject = { entityType: "wedding_project", entityId: request.projectId };
    return this.sender.tell(() => this.handlers(request), key, subject, FAILURE);
  }

  /** Whoever has it, while they can still open it; else whoever runs the wedding, or its whole team. */
  private async handlers(request: RequestRow): Promise<string[]> {
    const { projectId, assignedUserId } = request;
    const seats = await this.records.teamsOf([projectId]);
    if (assignedUserId !== null) {
      if (seats.some(({ id }) => id === assignedUserId)) return [assignedUserId];
      const { isAboutHotel } = peopleOf(request);
      const about = { projectId, subjects: isAboutHotel ? (["hotel"] as const) : [] };
      const [reaching] = await this.principals.staffHolding(READ, [assignedUserId], about);
      if (reaching) return [reaching.id];
    }
    const leads = seats.filter(({ isLead }) => isLead);
    return (leads.length > 0 ? leads : seats).map(({ id }) => id);
  }
}
