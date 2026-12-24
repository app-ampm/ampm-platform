import { Injectable } from "@nestjs/common";
import {
  errors,
  type ExternalVenueCreateRequest,
  type ExternalVenueUpdateRequest,
  type WeddingPlaces,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import { functionsHeldAt } from "../../db/wedding-functions.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import {
  createImages,
  deleteImages,
  updateImages,
  type ChildAuditImages,
} from "../hotels/hotel-child-audit.js";
import { stillHeldAt, toExternalVenue } from "./wedding-places.view.js";
import { WeddingPlacesService } from "./wedding-places.service.js";
import { WeddingRecords } from "./wedding-records.service.js";
import { WeddingVenuesRepository, type ExternalVenueRow } from "./wedding-venues.repository.js";

/** A venue as its audit compares it: every field, whose names alone are recorded. */
const audited = (row: ExternalVenueRow) => ({ ...toExternalVenue(row, { showContact: true }) });

/**
 * A wedding's venues outside its hotels (TW-33, A-18, D-311): a temple, a lawn, a beach. The audit names
 * the fields a write changed and never their values, so a contact's phone stays out of it. One with a
 * function at it stays until the function is moved or cancelled.
 */
@Injectable()
export class WeddingVenuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly places: WeddingPlacesService,
    private readonly venues: WeddingVenuesRepository,
    private readonly audit: AuditService,
  ) {}

  async add(
    principal: Principal,
    access: Access,
    projectId: string,
    request: ExternalVenueCreateRequest,
  ): Promise<WeddingPlaces> {
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      const row = await this.venues.create(projectId, request, staffId(principal), tx);
      await this.record("create", projectId, row.id, createImages(audited(row)), tx);
    });
    return this.places.view(principal, projectId);
  }

  async update(
    principal: Principal,
    access: Access,
    projectId: string,
    id: string,
    request: ExternalVenueUpdateRequest,
  ): Promise<WeddingPlaces> {
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      const stored = await this.require(projectId, id, tx);
      const row = await this.venues.update(id, request, staffId(principal), tx);
      const images = updateImages(audited(stored), audited(row));
      await this.record("update", projectId, id, images, tx);
    });
    return this.places.view(principal, projectId);
  }

  async remove(
    principal: Principal,
    access: Access,
    projectId: string,
    id: string,
  ): Promise<WeddingPlaces> {
    await this.records.requireOpen(principal, access, projectId);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const stored = await this.require(projectId, id, tx);
      const held = await functionsHeldAt(tx, projectId, { externalVenueId: id });
      if (held.length > 0) throw errors.conflict(stillHeldAt(stored.name, held));
      if (!(await this.venues.remove(id, staffId(principal), tx))) throw errors.notFound();
      await this.record("delete", projectId, id, deleteImages(stored), tx);
    });
    return this.places.view(principal, projectId);
  }

  private async require(
    projectId: string,
    id: string,
    tx: Prisma.TransactionClient,
  ): Promise<ExternalVenueRow> {
    const row = await this.venues.find(projectId, id, tx);
    if (!row) throw errors.notFound();
    return row;
  }

  private async record(
    action: "create" | "update" | "delete",
    projectId: string,
    entityId: string,
    images: ChildAuditImages,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await this.audit.record(
      { action, entityType: "external_venue", entityId, projectId, ...images },
      tx,
    );
  }
}
