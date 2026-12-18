import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";

const SOURCE_SELECT = {
  id: true,
  sourceKey: true,
  name: true,
  isActive: true,
  _count: { select: { leads: { where: { deletedAt: null } } } },
} as const;

const SERVICE_SELECT = {
  id: true,
  serviceKey: true,
  name: true,
  category: true,
  isActive: true,
} as const;

/** A lead source with how many live leads are filed under it. */
export interface LeadSourceRow {
  readonly id: string;
  readonly sourceKey: string;
  readonly name: string;
  readonly isActive: boolean;
  readonly _count: { readonly leads: number };
}

/** A service-type catalogue row, active or retired. */
export interface ServiceTypeAdminRow {
  readonly id: string;
  readonly serviceKey: string;
  readonly name: string;
  readonly category: string;
  readonly isActive: boolean;
}

/** The name and active switch of a reference row, as a write changes them. */
export interface ReferenceRowChange {
  readonly name?: string;
  readonly isActive?: boolean;
}

/**
 * Lead sources and service types for TW-93 (W7 slice 7d-1), retired rows included, so a Super Admin can
 * bring one back. Never the rows' deletion: a source or a service other records point at is retired.
 */
@Injectable()
export class ReferenceDataRepository {
  constructor(private readonly prisma: PrismaService) {}

  async leadSources(): Promise<LeadSourceRow[]> {
    return this.prisma.leadSource.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      select: SOURCE_SELECT,
    });
  }

  async findLeadSource(id: string): Promise<LeadSourceRow | null> {
    return this.prisma.leadSource.findFirst({
      where: { id, deletedAt: null },
      select: SOURCE_SELECT,
    });
  }

  /** Whether a source already holds the key, live or not (the key is unique across every row). */
  async sourceKeyTaken(sourceKey: string): Promise<boolean> {
    return (await this.prisma.leadSource.count({ where: { sourceKey } })) > 0;
  }

  async createLeadSource(sourceKey: string, name: string, actorId: string): Promise<LeadSourceRow> {
    return this.prisma.leadSource.create({
      data: { sourceKey, name, createdBy: actorId, updatedBy: actorId },
      select: SOURCE_SELECT,
    });
  }

  async updateLeadSource(
    id: string,
    change: ReferenceRowChange,
    actorId: string,
  ): Promise<LeadSourceRow> {
    return this.prisma.leadSource.update({
      where: { id },
      data: { ...change, updatedBy: actorId },
      select: SOURCE_SELECT,
    });
  }

  async serviceTypes(): Promise<ServiceTypeAdminRow[]> {
    return this.prisma.serviceType.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
      select: SERVICE_SELECT,
    });
  }

  async findServiceType(id: string): Promise<ServiceTypeAdminRow | null> {
    return this.prisma.serviceType.findFirst({
      where: { id, deletedAt: null },
      select: SERVICE_SELECT,
    });
  }

  async updateServiceType(
    id: string,
    change: ReferenceRowChange,
    actorId: string,
  ): Promise<ServiceTypeAdminRow> {
    return this.prisma.serviceType.update({
      where: { id },
      data: { ...change, updatedBy: actorId },
      select: SERVICE_SELECT,
    });
  }
}
