import { Injectable } from "@nestjs/common";
import { errors, type WeddingDetailsRequest, type WeddingDetailsView } from "@ampm/core";

import { findAccountIdForUser } from "../../../db/account-lookup.js";
import { PrismaService } from "../../../db/prisma.service.js";
import { AuditService } from "../../../policy/audit.service.js";
import type { Principal } from "../../../policy/principal.types.js";
import { beforeImage } from "./account-patches.js";
import { assertWeddingAhead } from "../wedding-dates.js";
import { PortalWeddingRepository } from "./portal-wedding.repository.js";
import { toWeddingPatch, toWeddingView } from "./portal-wedding.view.js";

/** Dates left as they were may have passed since: only the ones a client enters now are held to it. */
function areDatesNew(request: WeddingDetailsRequest, held: WeddingDetailsView): boolean {
  return (
    request.tentativeDateFrom !== held.tentativeDateFrom ||
    request.tentativeDateTo !== held.tentativeDateTo
  );
}

/**
 * The "Your wedding" step (CP-11, Q2, D-218): a client reads and confirms the wedding details on their
 * own account, looked up from the principal (never the request). Anyone else, a demo prospect
 * included, gets the 404 of a record that does not exist. A confirmation is audited with exactly
 * what changed, in the same transaction.
 */
@Injectable()
export class PortalWeddingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly wedding: PortalWeddingRepository,
    private readonly audit: AuditService,
  ) {}

  async get(principal: Principal): Promise<WeddingDetailsView> {
    const { found } = await this.own(principal);
    return toWeddingView(found.row, found.lead);
  }

  async confirm(principal: Principal, request: WeddingDetailsRequest): Promise<WeddingDetailsView> {
    const { accountId, userId, found } = await this.own(principal);
    if (areDatesNew(request, toWeddingView(found.row, found.lead))) assertWeddingAhead(request);
    const patch = toWeddingPatch(found.row, request, new Date());
    await this.prisma.$transaction(async (tx) => {
      await this.wedding.save(accountId, patch, userId, tx);
      await this.audit.record(
        {
          action: "update",
          entityType: "client_account",
          entityId: accountId,
          before: beforeImage(found.row, patch),
          after: patch,
        },
        tx,
      );
    });
    return this.get(principal);
  }

  private async own(principal: Principal) {
    if (principal.type !== "client") throw errors.notFound();
    const accountId = await findAccountIdForUser(this.prisma, principal.userId);
    const found = accountId === null ? null : await this.wedding.find(accountId);
    if (accountId === null || found === null) throw errors.notFound();
    return { accountId, userId: principal.userId, found };
  }
}
