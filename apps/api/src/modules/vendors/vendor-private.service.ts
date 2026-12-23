import { Injectable } from "@nestjs/common";
import {
  errors,
  type VendorContact,
  type VendorContactRequest,
  type VendorNotes,
  type VendorNotesRequest,
} from "@ampm/core";

import { changesOf, isChanged } from "../../common/changes.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { staffId, type Principal } from "../../policy/principal.types.js";
import { VendorPrivateRepository } from "./vendor-private.repository.js";
import { VendorsRepository } from "./vendors.repository.js";

type Tx = Prisma.TransactionClient;

/**
 * Who AMPM rings at a vendor, and what the team thinks of it (AC-08.5, D-328). Each is read and written whole, by
 * the holders of its own permission. The audit names the fields that changed and never their values, so the log
 * holds no phone, no email and nobody's opinion.
 */
@Injectable()
export class VendorPrivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vendors: VendorsRepository,
    private readonly parts: VendorPrivateRepository,
    private readonly audit: AuditService,
  ) {}

  async contact(id: string): Promise<VendorContact> {
    return found(await this.parts.contact(id));
  }

  async notes(id: string): Promise<VendorNotes> {
    return found(await this.parts.notes(id));
  }

  writeContact(
    principal: Principal,
    id: string,
    contact: VendorContactRequest,
  ): Promise<VendorContact> {
    return this.write(principal, id, contact, (tx) => this.parts.contact(id, tx));
  }

  writeNotes(principal: Principal, id: string, notes: VendorNotesRequest): Promise<VendorNotes> {
    return this.write(principal, id, notes, (tx) => this.parts.notes(id, tx));
  }

  private write<T extends VendorContact | VendorNotes>(
    principal: Principal,
    id: string,
    next: T,
    read: (tx: Tx) => Promise<T | null>,
  ): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      if (!(await this.vendors.lock(id, tx))) throw errors.notFound();
      const stored = found(await read(tx));
      const changes = changesOf<object>(stored, next);
      if (!isChanged(changes)) return stored;
      await this.parts.update(id, next, staffId(principal), tx);
      const after = { changedFields: Object.keys(changes.after) };
      await this.audit.record(
        { action: "update", entityType: "vendor", entityId: id, after, maskImages: false },
        tx,
      );
      return next;
    });
  }
}

function found<T>(part: T | null): T {
  if (part === null) throw errors.notFound();
  return part;
}
