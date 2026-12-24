import { Injectable } from "@nestjs/common";
import type { VendorContact, VendorNotes } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";

const CONTACT_SELECT = { contactName: true, phone: true, email: true } as const;
const NOTES_SELECT = { internalRating: true, internalNotes: true } as const;
const BANK_SELECT = { name: true, bankDetailsDocumentId: true } as const;

const standing = (id: string) => ({ id, deletedAt: null, isDemo: false });

/**
 * The restricted columns of `vendors`, one group a query, so none is ever read with another (AC-08.5). Each write
 * is of a vendor the caller holds (`VendorsRepository.lock`).
 */
@Injectable()
export class VendorPrivateRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** RESTRICTED-CONTACT. */
  contact(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<VendorContact | null> {
    return client.vendor.findFirst({ where: standing(id), select: CONTACT_SELECT });
  }

  /** RESTRICTED-NOTES. */
  notes(id: string, client: Prisma.TransactionClient = this.prisma): Promise<VendorNotes | null> {
    return client.vendor.findFirst({ where: standing(id), select: NOTES_SELECT });
  }

  /** RESTRICTED-BANK: which document says where they are paid, and the name it is filed under. */
  bankPaper(
    id: string,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<{ readonly name: string; readonly bankDetailsDocumentId: string | null } | null> {
    return client.vendor.findFirst({ where: standing(id), select: BANK_SELECT });
  }

  async update(
    id: string,
    change: VendorContact | VendorNotes | { readonly bankDetailsDocumentId: string },
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    await tx.vendor.update({
      where: { id },
      data: { ...change, updatedBy: actorId },
      select: { id: true },
    });
  }
}
