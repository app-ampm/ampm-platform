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
import { ClosingRecords, type OpenOf } from "./closing-records.service.js";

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
    private readonly standing: ClosingRecords,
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

  /** Answers with the item as it was. The change is told what of it is open as the wedding is held. */
  write(
    principal: Principal,
    { projectId, key }: ClosingItemParam,
    change: (row: ClosingItemRow, open: OpenOf) => ItemChange,
  ): Promise<ClosingItemRow> {
    const actorId = staffId(principal);
    return this.prisma.$transaction(async (tx: Tx) => {
      const { status } = await this.records.hold(projectId, tx);
      if (status !== "closure") throw errors.conflict("This wedding isn’t being closed yet");
      const row = (await this.items.itemsMade(projectId, actorId, tx)).get(key);
      if (!row) throw errors.notFound();
      const made = change(row, (await this.standing.open(projectId, tx))[key]);
      if (made) await this.save(projectId, row, made, actorId, tx);
      return row;
    });
  }

  /**
   * Ends every leave a wedding was closed with, as it is opened again (D-449): it was given for that closing, and what is
   * still open is asked about anew. The caller holds the wedding.
   */
  async endLeave(projectId: string, actorId: string, tx: Tx): Promise<void> {
    for (const row of (await this.items.items(projectId, tx)).values()) {
      if (row.exceptionStatus !== "allowed") continue;
      const patch = { exceptionStatus: "ended" } as const;
      const said = { before: { exception: "allowed" }, after: { exception: "ended" } };
      await this.save(projectId, row, { patch, action: "update", ...said }, actorId, tx);
    }
  }

  private async save(
    projectId: string,
    { id, itemKey: key }: ClosingItemRow,
    { patch, action, before, after }: NonNullable<ItemChange>,
    actorId: string,
    tx: Tx,
  ): Promise<void> {
    await this.items.update(id, patch, actorId, tx);
    const about = { entityType: CLOSING_ITEM, entityId: id, projectId };
    await this.audit.record(
      { action, ...about, before: { key, ...before }, after: { key, ...after } },
      tx,
    );
  }
}
