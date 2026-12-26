import { Injectable } from "@nestjs/common";
import { errors, type ClosingItemParam } from "@ampm/core";
import { mayOnClosing } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { CLOSING_ITEM } from "./closing-keys.js";
import {
  ClosingListRepository,
  type ClosingItemPatch,
  type ClosingItemRow,
} from "./closing-list.repository.js";

type Tx = Prisma.TransactionClient;

/** What one change does to an item, and what the audit log keeps of it; null when nothing has to change. */
export type ItemChange = {
  readonly patch: ClosingItemPatch;
  readonly action: "update" | "approve";
  readonly before: object;
  readonly after: object;
} | null;

/**
 * One change of an item, whoever makes it: they settle it, the wedding is being closed and is held, the item is as they
 * saw it, and what they did is on the record.
 */
@Injectable()
export class ClosingItemRecord {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly items: ClosingListRepository,
    private readonly audit: AuditService,
  ) {}

  /** Refuses whoever has nothing to do with this item: it isn't there for them. */
  async require(
    principal: Principal,
    access: Access,
    { projectId, key }: ClosingItemParam,
  ): Promise<void> {
    await this.records.requireOpen(principal, access, projectId);
    const caller = toPolicyPrincipal(principal);
    if (mayOnClosing(caller, "update", key, projectId)) return;
    throw mayOnClosing(caller, "read", key, projectId) ? errors.forbidden() : errors.notFound();
  }

  /** Answers with the item as it was. */
  write(
    principal: Principal,
    { projectId, key }: ClosingItemParam,
    change: (row: ClosingItemRow) => ItemChange,
  ): Promise<ClosingItemRow> {
    const actorId = staffId(principal);
    return this.prisma.$transaction(async (tx: Tx) => {
      const { status } = await this.records.hold(projectId, tx);
      if (status !== "closure") throw errors.conflict("This wedding isn’t being closed yet");
      const row = (await this.items.itemsMade(projectId, actorId, tx)).get(key);
      if (!row) throw errors.notFound();
      const made = change(row);
      if (!made) return row;
      const { patch, action, before, after } = made;
      await this.items.update(row.id, patch, actorId, tx);
      const about = { entityType: CLOSING_ITEM, entityId: row.id, projectId };
      await this.audit.record(
        { action, ...about, before: { key, ...before }, after: { key, ...after } },
        tx,
      );
      return row;
    });
  }
}
