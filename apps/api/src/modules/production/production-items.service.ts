import { Injectable } from "@nestjs/common";
import {
  errors,
  MAX_PRODUCTION_ITEMS,
  type ProductionItemCreateRequest,
  type ProductionItemMoveRequest,
  type ProductionItemUpdateRequest,
  type WeddingProduction,
} from "@ampm/core";
import { canTransition } from "@ampm/policy";

import { changesOf, isChanged } from "../../common/changes.js";
import type { Access } from "../../common/request-context.js";
import { whenItHappened } from "../../common/when-it-happened.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { mayMarkChecks } from "../readiness/check-rights.js";
import { ChecksRepository } from "../readiness/checks.repository.js";
import { ChosenVendors } from "../vendors/options/chosen-vendors.service.js";
import { ItemChecks } from "./item-checks.service.js";
import {
  ProductionItemsRepository,
  type ProductionItemData,
  type ProductionItemRow,
} from "./production-items.repository.js";
import { ITEM, PRODUCTION } from "./production-keys.js";
import { Production } from "./production.service.js";

/** One thing of one wedding. */
export interface ProductionItemAt {
  readonly projectId: string;
  readonly itemId: string;
}

type Tx = Prisma.TransactionClient;
type Terms = Required<ProductionItemUpdateRequest>;

const CHANGED = "Somebody changed this meanwhile. Look at it again";
const NOT_THEIR_CHECK = "Somebody who marks this wedding’s checks says which one it stands behind";
const OWNER = { key: `${PRODUCTION}.read`, path: "ownerId" } as const;

const termsOf = (row: ProductionItemRow): Terms => ({
  category: row.category,
  description: row.description,
  quantity: row.quantity,
  ownerId: row.ownerUserId,
  vendorOptionId: row.vendorAssignmentId,
  checkId: row.checklistItemId,
  readyBy: row.readyBy?.toISOString() ?? null,
  notes: row.notes,
});

const toStored = (terms: Terms): ProductionItemData => {
  const { ownerId, vendorOptionId, checkId, readyBy, ...rest } = terms;
  return {
    ...rest,
    ownerUserId: ownerId,
    vendorAssignmentId: vendorOptionId,
    checklistItemId: checkId,
    readyBy: readyBy === null ? null : new Date(readyBy),
  };
};

/** What a function's stage, light, sound and power need (TW-64), from the list to the van home. */
@Injectable()
export class ProductionItems {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly items: ProductionItemsRepository,
    private readonly production: Production,
    private readonly functions: StandingFunctions,
    private readonly vendors: ChosenVendors,
    private readonly readers: TeamReaders,
    private readonly checks: ChecksRepository,
    private readonly itemChecks: ItemChecks,
    private readonly audit: AuditService,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    { functionId, ...terms }: ProductionItemCreateRequest,
  ): Promise<WeddingProduction> {
    await this.records.requireOpen(principal, access, projectId);
    await this.assertOwner(projectId, terms.ownerId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const at = { projectId, functionId };
      await this.functions.requireOne(projectId, functionId, tx);
      const { vendorOptionId, checkId } = terms;
      const links = { vendorOptionId, checkId: checkId ?? undefined };
      await this.assertLinks(principal, at, links, tx);
      if ((await this.items.count(functionId, tx)) >= MAX_PRODUCTION_ITEMS) {
        throw errors.conflict(`A function has ${MAX_PRODUCTION_ITEMS} things at most`);
      }
      const actorId = staffId(principal);
      const id = await this.items.add(at, toStored(terms), actorId, tx);
      const event = { action: "create", entityType: ITEM, entityId: id } as const;
      await this.audit.record({ ...event, projectId, after: { functionId, ...terms } }, tx);
      const by = { id, name: terms.description, principal, when: new Date() };
      await this.itemChecks.follow(projectId, [terms.checkId], by, tx);
    });
    return this.production.read(principal, projectId);
  }

  async change(
    principal: Principal,
    access: Access,
    at: ProductionItemAt,
    request: ProductionItemUpdateRequest,
  ): Promise<WeddingProduction> {
    const { projectId } = at;
    await this.records.requireOpen(principal, access, projectId);
    await this.assertOwner(projectId, request.ownerId ?? null);
    const actorId = staffId(principal);
    await this.write(at, async (row, tx) => {
      const stored = termsOf(row);
      const { before, after } = changesOf(stored, request);
      if (!isChanged({ before, after })) return;
      await this.assertLinks(principal, { projectId, functionId: row.functionId }, after, tx);
      const next = { ...stored, ...after };
      await this.items.update(row.id, toStored(next), actorId, tx);
      const event = { action: "update", entityType: ITEM, entityId: row.id } as const;
      await this.audit.record({ ...event, projectId, before, after }, tx);
      if (after.checkId === undefined) return;
      const by = { id: row.id, name: next.description, principal, when: new Date() };
      await this.itemChecks.follow(projectId, [stored.checkId, next.checkId], by, tx);
    });
    return this.production.read(principal, projectId);
  }

  async move(
    principal: Principal,
    access: Access,
    at: ProductionItemAt,
    { status, version, happenedAt }: ProductionItemMoveRequest,
  ): Promise<WeddingProduction> {
    const { projectId } = at;
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    await this.write(at, async (row, tx) => {
      if (row.status === status) return;
      if (row.version !== version) throw errors.conflict(CHANGED);
      const holder = toPolicyPrincipal(principal);
      if (!canTransition(holder, ITEM, row.status, status, { projectId })) {
        throw errors.forbidden("This isn't yours to change");
      }
      const when = whenItHappened(happenedAt, new Date());
      await this.items.update(row.id, { status }, actorId, tx);
      const event = { action: "update", entityType: ITEM, entityId: row.id } as const;
      const after = { status, happenedAt: when.toISOString() };
      await this.audit.record({ ...event, projectId, before: { status: row.status }, after }, tx);
      const by = { id: row.id, name: row.description, principal, when };
      await this.itemChecks.follow(projectId, [row.checklistItemId], by, tx);
    });
    return this.production.read(principal, projectId);
  }

  async remove(
    principal: Principal,
    access: Access,
    at: ProductionItemAt,
  ): Promise<WeddingProduction> {
    const { projectId } = at;
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    await this.write(at, async (row, tx) => {
      await this.items.update(row.id, { deletedAt: new Date() }, actorId, tx);
      const event = { action: "delete", entityType: ITEM, entityId: row.id } as const;
      const before = { ...termsOf(row), status: row.status };
      await this.audit.record({ ...event, projectId, before }, tx);
      const by = { id: row.id, name: row.description, principal, when: new Date() };
      await this.itemChecks.follow(projectId, [row.checklistItemId], by, tx);
    });
    return this.production.read(principal, projectId);
  }

  private async write(
    { projectId, itemId }: ProductionItemAt,
    change: (row: ProductionItemRow, tx: Tx) => Promise<void>,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const row = await this.items.find(projectId, itemId, tx);
      if (!row) throw errors.notFound();
      await change(row, tx);
    });
  }

  private async assertOwner(projectId: string, ownerId: string | null): Promise<void> {
    if (ownerId) await this.readers.assertOne(projectId, OWNER, ownerId);
  }

  /** A vendor the family chose, and a check of the same function, from somebody who marks the wedding's checks. */
  private async assertLinks(
    principal: Principal,
    { projectId, functionId }: { readonly projectId: string; readonly functionId: string },
    { vendorOptionId, checkId }: ProductionItemUpdateRequest,
    tx: Tx,
  ): Promise<void> {
    await this.vendors.assertOne(projectId, vendorOptionId, tx);
    // The same words whether or not there is such a check: whoever doesn't read them is told nothing of them.
    if (checkId === undefined) return;
    if (!mayMarkChecks(principal, projectId)) {
      throw errors.validation([{ path: "checkId", message: NOT_THEIR_CHECK }]);
    }
    if (checkId === null) return;
    const check = await this.checks.find(projectId, checkId, tx);
    if (check?.checklist.functionId === functionId) return;
    const message = "Choose one of this function’s checks";
    throw errors.validation([{ path: "checkId", message }]);
  }
}
