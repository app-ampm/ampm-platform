import { Injectable } from "@nestjs/common";
import {
  vendorCategoryKeyFor,
  errors,
  type VendorCategoryCreateRequest,
  type VendorCategoryList,
  type VendorCategoryUpdateRequest,
  type VendorCategoryView,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import {
  VendorCategoriesRepository,
  type VendorCategoryRow,
} from "./vendor-categories.repository.js";

const toView = ({ categoryKey, ...row }: VendorCategoryRow): VendorCategoryView => ({
  ...row,
  key: categoryKey,
});

/** What a vendor does first, and what it does besides. */
export interface VendorDoes {
  readonly primaryCategoryId: string;
  readonly otherCategoryIds: readonly string[];
}

/**
 * What vendors do for a wedding: the Vendor Coordinator and the Super Admin add, rename, order and retire the
 * categories. A key never changes, so a rename shows on every vendor of the category, and a retired one stays on
 * the vendors that have it.
 */
@Injectable()
export class VendorCategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly categories: VendorCategoriesRepository,
    private readonly audit: AuditService,
  ) {}

  async list(): Promise<VendorCategoryList> {
    return { items: (await this.categories.list()).map(toView) };
  }

  create({ name }: VendorCategoryCreateRequest, actorId: string): Promise<VendorCategoryView> {
    return this.prisma.$transaction(async (tx) => {
      const categoryKey = vendorCategoryKeyFor(name);
      if (await this.categories.keyTaken(categoryKey, tx)) {
        throw errors.conflict("There is a category with this name already");
      }
      const sortOrder = await this.categories.nextPlace(tx);
      const row = await this.categories.create({ categoryKey, name, sortOrder }, actorId, tx);
      await this.record({ action: "create", entityId: row.id, after: { categoryKey, name } }, tx);
      return toView(row);
    });
  }

  update(
    id: string,
    request: VendorCategoryUpdateRequest,
    actorId: string,
  ): Promise<VendorCategoryView> {
    return this.prisma.$transaction(async (tx) => {
      const stored = await this.categories.find(id, tx);
      if (!stored) throw errors.notFound();
      const changes = changesOf<VendorCategoryUpdateRequest>(stored, request);
      if (!isChanged(changes)) return toView(stored);
      const row = await this.categories.update(id, changes.after, actorId, tx);
      await this.record({ action: "update", entityId: id, ...changes }, tx);
      return toView(row);
    });
  }

  /**
   * Refuses to give a vendor a category there is none of, or a retired one, on the field that names it. One it
   * `had` already stays, retired or not.
   */
  async requireInUse(
    next: VendorDoes,
    had: VendorDoes | null,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const kept = new Set(had ? [had.primaryCategoryId, ...had.otherCategoryIds] : []);
    const others = next.otherCategoryIds.filter((id) => !kept.has(id));
    const first = kept.has(next.primaryCategoryId) ? [] : [next.primaryCategoryId];
    if (first.length + others.length === 0) return;
    const inUse = await this.categories.inUse([...first, ...others], tx);
    const refuse = (path: string) =>
      errors.validation([{ path, message: "Choose a category that is in use" }]);
    if (!first.every((id) => inUse.has(id))) throw refuse("primaryCategoryId");
    if (!others.every((id) => inUse.has(id))) throw refuse("otherCategoryIds");
  }

  /** Whether vendors can be offered for this now. */
  async isInUse(id: string, tx: Prisma.TransactionClient): Promise<boolean> {
    return (await this.categories.inUse([id], tx)).has(id);
  }

  private async record(
    event: Omit<AuditInput, "entityType">,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record({ entityType: "vendor_category", ...event }, tx);
  }
}
