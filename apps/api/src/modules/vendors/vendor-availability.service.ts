import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  VENDOR_DAYS_REFUSAL,
  type VendorAvailabilityCreateRequest,
  type VendorAvailabilityUpdateRequest,
  type VendorAvailabilityWindow,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import { PrismaService } from "../../db/prisma.service.js";
import { isoDay } from "../../db/stored-times.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService, type AuditInput } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { VendorAvailabilityReads } from "./vendor-availability-reads.service.js";
import {
  VendorAvailabilityRepository,
  type VendorWindowRow,
} from "./vendor-availability.repository.js";
import { VendorsRepository } from "./vendors.repository.js";

type Tx = Prisma.TransactionClient;

export interface WindowAt {
  readonly vendorId: string;
  readonly windowId: string;
}

const storedWindow = ({ dateFrom, dateTo, status, source, note }: VendorWindowRow) => ({
  dateFrom: isoDay(dateFrom),
  dateTo: isoDay(dateTo),
  status,
  source,
  note,
});

const refuse = (message: string) => errors.validation([{ path: "dateTo", message }]);

function assertDays({ dateFrom, dateTo }: { readonly dateFrom: string; readonly dateTo: string }) {
  if (dateTo < dateFrom) throw refuse(VENDOR_DAYS_REFUSAL);
  if (dateTo < indiaDay(new Date())) throw refuse("These days are over already");
}

/**
 * What a vendor tells AMPM of its days (GP-21, D-328), as the Vendor Coordinator writes it down. The system keeps
 * who heard it and when, each time the days or what was said of them change, or when somebody asked again and it
 * is still so. Nothing is taken off: days a vendor gives back are changed to free.
 */
@Injectable()
export class VendorAvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vendors: VendorsRepository,
    private readonly windows: VendorAvailabilityRepository,
    private readonly reads: VendorAvailabilityReads,
    private readonly audit: AuditService,
  ) {}

  create(
    principal: Principal,
    vendorId: string,
    request: VendorAvailabilityCreateRequest,
  ): Promise<VendorAvailabilityWindow> {
    assertDays(request);
    return this.write(vendorId, async (tx) => {
      const row = await this.windows.create(vendorId, request, heardBy(principal), tx);
      const after = { ...request, windowId: row.id };
      await this.record({ action: "create", entityId: vendorId, after }, tx);
      return row;
    });
  }

  update(
    principal: Principal,
    at: WindowAt,
    request: VendorAvailabilityUpdateRequest,
  ): Promise<VendorAvailabilityWindow> {
    return this.write(at.vendorId, async (tx) => {
      const row = await this.require(at, tx);
      const stored = storedWindow(row);
      const changes = changesOf<VendorAvailabilityUpdateRequest>(stored, request);
      if (!isChanged(changes)) return row;
      if ("dateFrom" in changes.after || "dateTo" in changes.after) {
        assertDays({ ...stored, ...changes.after });
      }
      const isNoteAlone = Object.keys(changes.after).every((field) => field === "note");
      const heard = isNoteAlone ? null : heardBy(principal);
      const actorId = staffId(principal);
      const updated = await this.windows.update(row.id, changes.after, heard, actorId, tx);
      const { before, after } = changes;
      await this.recordChange(at, { before, after }, tx);
      return updated;
    });
  }

  /** Somebody asked again, and it is still so. */
  confirm(principal: Principal, at: WindowAt): Promise<VendorAvailabilityWindow> {
    return this.write(at.vendorId, async (tx) => {
      const row = await this.require(at, tx);
      const heard = heardBy(principal);
      const updated = await this.windows.update(row.id, {}, heard, heard.verifiedBy, tx);
      const before = { verifiedAt: row.verifiedAt.toISOString() };
      const after = { verifiedAt: heard.verifiedAt.toISOString() };
      await this.recordChange(at, { before, after }, tx);
      return updated;
    });
  }

  private async write(
    vendorId: string,
    change: (tx: Tx) => Promise<VendorWindowRow>,
  ): Promise<VendorAvailabilityWindow> {
    const row = await this.prisma.$transaction(async (tx) => {
      if (!(await this.vendors.lock(vendorId, tx))) throw errors.notFound();
      return change(tx);
    });
    return this.reads.toView(row);
  }

  private async require(at: WindowAt, tx: Tx): Promise<VendorWindowRow> {
    const row = await this.windows.find(at, tx);
    if (!row) throw errors.notFound();
    return row;
  }

  private async recordChange(
    { vendorId, windowId }: WindowAt,
    { before, after }: { readonly before: object; readonly after: object },
    tx: Tx,
  ): Promise<void> {
    const images = { before: { windowId, ...before }, after: { windowId, ...after } };
    await this.record({ action: "update", entityId: vendorId, ...images }, tx);
  }

  /** On the vendor, so its history holds what was said of its days too. */
  private async record(event: Omit<AuditInput, "entityType">, tx: Tx): Promise<void> {
    await this.audit.record({ entityType: "vendor", ...event }, tx);
  }
}

const heardBy = (principal: Principal) => ({
  verifiedAt: new Date(),
  verifiedBy: staffId(principal),
});
