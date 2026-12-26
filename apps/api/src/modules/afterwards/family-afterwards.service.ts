import { Injectable } from "@nestjs/common";
import {
  errors,
  isWeddingOver,
  type FamilyAfterwards,
  type FeedbackRequest,
  type WeddingProjectStatus,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { FEEDBACK } from "./afterwards-keys.js";
import { AfterwardsNotices } from "./afterwards-notices.js";
import { AfterwardsRepository } from "./afterwards.repository.js";
import { toOwnFeedback } from "./afterwards.view.js";

const TOLD = "You have told us already. Thank you.";
const NOT_YET = "We’ll ask you once your wedding is over";

/**
 * What a wedding's own family has once it is over (CP-40, CP-41, D-428): its photos, and once for each of them the form
 * that asks how it was. The form is theirs until their reading time ends, although nothing else on a closed wedding
 * changes. Anyone else, a demo prospect too, gets the 404 of a page that is not there.
 */
@Injectable()
export class FamilyAfterwardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly weddings: ClientWeddingsService,
    private readonly records: WeddingRecords,
    private readonly after: AfterwardsRepository,
    private readonly audit: AuditService,
    private readonly notices: AfterwardsNotices,
  ) {}

  async read(principal: Principal, projectId: string): Promise<FamilyAfterwards> {
    const { userId, status } = await this.requireOwn(principal, projectId);
    return this.standing(projectId, userId, status);
  }

  async tell(
    principal: Principal,
    projectId: string,
    body: FeedbackRequest,
  ): Promise<FamilyAfterwards> {
    const { userId } = await this.requireOwn(principal, projectId);
    const status = await this.prisma.$transaction(async (tx) => {
      // Held, so two presses of one button are told apart.
      const wedding = await this.records.lock(projectId, tx);
      if (!isWeddingOver(wedding.status)) throw errors.conflict(NOT_YET);
      if (await this.after.feedbackOf(projectId, userId, tx)) throw errors.conflict(TOLD);
      const { id } = await this.after.tell(projectId, userId, body, tx);
      const about = { entityType: FEEDBACK, entityId: id, projectId };
      await this.audit.record({ action: "create", ...about, before: null, after: body }, tx);
      return wedding.status;
    });
    await this.notices.feedbackGiven(projectId);
    return this.standing(projectId, userId, status);
  }

  private async standing(
    projectId: string,
    userId: string,
    status: WeddingProjectStatus,
  ): Promise<FamilyAfterwards> {
    const isOver = isWeddingOver(status);
    const [gallery, told] = await Promise.all([
      isOver ? this.after.gallery(projectId) : null,
      this.after.feedbackOf(projectId, userId),
    ]);
    return { gallery, feedback: told && toOwnFeedback(told), isAsked: isOver && !told };
  }

  private async requireOwn(principal: Principal, projectId: string) {
    if (principal.type !== "client") throw errors.notFound();
    const { status } = await this.weddings.requireOwn(principal, projectId);
    return { userId: principal.userId, status };
  }
}
