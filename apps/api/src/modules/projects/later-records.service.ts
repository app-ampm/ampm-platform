import { Injectable } from "@nestjs/common";
import type {
  WeddingClientRecords,
  WeddingProjectLinkChoice,
  WeddingProjectLinkedCounts,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { ClientRecords, linkedCounts } from "./client-records.service.js";
import { WeddingRecords } from "./wedding-records.service.js";

/**
 * The client's records a wedding does not have yet, and adding them by hand (TW-32, D-347): what was left out
 * as it was made, or came in while the client had two weddings and nothing said which it was for. What a
 * client starts while they have one wedding joins it by itself (`WeddingAbout.joinedBy`).
 */
@Injectable()
export class LaterRecords {
  constructor(
    private readonly prisma: PrismaService,
    private readonly weddings: WeddingRecords,
    private readonly records: ClientRecords,
    private readonly audit: AuditService,
  ) {}

  async open(principal: Principal, access: Access, id: string): Promise<WeddingClientRecords> {
    const { accountId } = await this.weddings.require(principal, access, id);
    return this.records.unlinked(accountId);
  }

  /** Adds those chosen, all or none, with the booking steps of each enquiry. A closed wedding takes none. */
  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    choice: WeddingProjectLinkChoice,
  ): Promise<WeddingProjectLinkedCounts> {
    const { accountId } = await this.weddings.require(principal, access, projectId);
    const actorId = staffId(principal);
    return this.prisma.$transaction(async (tx) => {
      await this.weddings.hold(projectId, tx);
      const linked = await this.records.link({ accountId, projectId, actorId }, choice, tx);
      const wedding = { entityType: "wedding_project", entityId: projectId, projectId };
      await this.audit.record({ action: "update", ...wedding, after: { linked } }, tx);
      return linkedCounts(linked);
    });
  }
}
