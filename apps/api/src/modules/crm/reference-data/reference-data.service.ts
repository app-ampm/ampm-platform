import { Injectable } from "@nestjs/common";
import {
  errors,
  leadSourceKeyFor,
  serviceCategory,
  serviceKey,
  SYSTEM_LEAD_SOURCE_KEYS,
  type LeadSourceCreateRequest,
  type LeadSourceUpdateRequest,
  type ReferenceDataView,
  type ReferenceLeadSource,
  type ReferenceServiceType,
  type ServiceKey,
  type ServiceTypeUpdateRequest,
} from "@ampm/core";

import { AuditService } from "../../../policy/audit.service.js";
import { ConfigService } from "../../admin/config/config.service.js";
import {
  ReferenceDataRepository,
  type LeadSourceRow,
  type ReferenceRowChange,
  type ServiceTypeAdminRow,
} from "./reference-data.repository.js";

const CHARGEABLE_KEY = "consultancy.chargeable_services";
const SYSTEM_SOURCE =
  "The platform files leads under this source itself, so it can be renamed but not retired";

/**
 * TW-93 reference data (W7 slice 7d-1, D-237): the Super Admin adds lead sources and renames or retires
 * them and the service types. A key never changes, so a rename relabels every lead or agreement
 * filed under it. Whether a service is chargeable is the `consultancy.chargeable_services`
 * configuration entry, written through the configuration service, which audits it.
 */
@Injectable()
export class ReferenceDataService {
  constructor(
    private readonly repo: ReferenceDataRepository,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async view(): Promise<ReferenceDataView> {
    const [sources, services, chargeable] = await Promise.all([
      this.repo.leadSources(),
      this.repo.serviceTypes(),
      this.chargeableKeys(),
    ]);
    return {
      leadSources: sources.map(toSourceView),
      serviceTypes: services.map((row) => toServiceView(row, chargeable)),
    };
  }

  async createLeadSource(
    body: LeadSourceCreateRequest,
    actorId: string,
  ): Promise<ReferenceLeadSource> {
    const sourceKey = leadSourceKeyFor(body.name);
    if (await this.repo.sourceKeyTaken(sourceKey)) {
      throw errors.conflict("A lead source with this name already exists");
    }
    const row = await this.repo.createLeadSource(sourceKey, body.name, actorId);
    await this.record("create", "lead_source", row.id, null, sourceImage(row));
    return toSourceView(row);
  }

  async updateLeadSource(
    id: string,
    body: LeadSourceUpdateRequest,
    actorId: string,
  ): Promise<ReferenceLeadSource> {
    const before = await this.repo.findLeadSource(id);
    if (!before) throw errors.notFound("No such lead source");
    if (body.isActive === false && SYSTEM_LEAD_SOURCE_KEYS.includes(before.sourceKey)) {
      throw errors.conflict(SYSTEM_SOURCE);
    }
    const row = await this.repo.updateLeadSource(id, body, actorId);
    await this.record("update", "lead_source", id, sourceImage(before), sourceImage(row));
    return toSourceView(row);
  }

  async updateServiceType(
    id: string,
    body: ServiceTypeUpdateRequest,
    actorId: string,
  ): Promise<ReferenceServiceType> {
    const before = await this.repo.findServiceType(id);
    if (!before) throw errors.notFound("No such service type");
    const key = serviceKey.safeParse(before.serviceKey);
    if (body.chargeable !== undefined && !key.success) {
      throw errors.validation([
        { path: "chargeable", message: "The platform does not know this service's key" },
      ]);
    }
    const row = await this.applyRowChange(before, body, actorId);
    if (body.chargeable !== undefined && key.success) {
      await this.setChargeable(key.data, body.chargeable);
    }
    return toServiceView(row, await this.chargeableKeys());
  }

  private async applyRowChange(
    before: ServiceTypeAdminRow,
    body: ServiceTypeUpdateRequest,
    actorId: string,
  ): Promise<ServiceTypeAdminRow> {
    const change: ReferenceRowChange = { name: body.name, isActive: body.isActive };
    if (change.name === undefined && change.isActive === undefined) return before;
    const row = await this.repo.updateServiceType(before.id, change, actorId);
    await this.record("update", "service_type", row.id, serviceImage(before), serviceImage(row));
    return row;
  }

  /** Adds or removes one key from the configured chargeable set, leaving the others as they are. */
  private async setChargeable(key: ServiceKey, chargeable: boolean): Promise<void> {
    const current = await this.chargeableKeys();
    if (current.includes(key) === chargeable) return;
    const next = chargeable ? [...current, key] : current.filter((each) => each !== key);
    await this.config.set(CHARGEABLE_KEY, { chargeableServiceKeys: next });
  }

  private async chargeableKeys(): Promise<ServiceKey[]> {
    return (await this.config.get(CHARGEABLE_KEY)).chargeableServiceKeys;
  }

  private async record(
    action: "create" | "update",
    entityType: string,
    entityId: string,
    before: Record<string, unknown> | null,
    after: Record<string, unknown>,
  ): Promise<void> {
    await this.audit.record({ action, entityType, entityId, before, after, maskImages: false });
  }
}

function sourceImage(row: LeadSourceRow): Record<string, unknown> {
  return { sourceKey: row.sourceKey, name: row.name, isActive: row.isActive };
}

function serviceImage(row: ServiceTypeAdminRow): Record<string, unknown> {
  return { serviceKey: row.serviceKey, name: row.name, isActive: row.isActive };
}

function toSourceView(row: LeadSourceRow): ReferenceLeadSource {
  return {
    id: row.id,
    sourceKey: row.sourceKey,
    name: row.name,
    isActive: row.isActive,
    isSystem: SYSTEM_LEAD_SOURCE_KEYS.includes(row.sourceKey),
    leadCount: row._count.leads,
  };
}

function toServiceView(
  row: ServiceTypeAdminRow,
  chargeable: readonly ServiceKey[],
): ReferenceServiceType {
  const key = serviceKey.safeParse(row.serviceKey);
  return {
    id: row.id,
    serviceKey: row.serviceKey,
    name: row.name,
    category: serviceCategory.parse(row.category),
    isActive: row.isActive,
    chargeable: key.success && chargeable.includes(key.data),
    canBeChargeable: key.success,
  };
}
