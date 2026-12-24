import { Injectable } from "@nestjs/common";
import { errors, type VendorAssignmentStatus } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";

/** One vendor of one wedding. */
export interface VendorAt {
  readonly projectId: string;
  readonly optionId: string;
}

/** What a contract or an invoice needs to know of a vendor on the wedding. */
export interface VendorOnWedding {
  readonly name: string;
  readonly status: VendorAssignmentStatus;
}

/** Whoever keeps a wedding's vendors, as this module's contracts and the invoices reach them. */
export interface KeepsWeddingVendors {
  /** The vendor, held still until the change is saved; null when the wedding has none such. */
  hold(at: VendorAt, tx: Prisma.TransactionClient): Promise<VendorOnWedding | null>;
  /** A contract with it was signed or ended: it moves to where that leaves it, in the same change. */
  contractMoved(at: VendorAt, actorId: string, tx: Prisma.TransactionClient): Promise<void>;
  /** A contract with one was signed, and saved: those who should know are told. */
  tellSigned(projectId: string, actorId: string): Promise<void>;
}

/**
 * The vendors of a wedding, for its contracts and invoices (D-335). The vendors module stands above the budget
 * (architecture §5), so the module that joins the two says here who keeps them, and this one imports neither.
 *
 * @example
 * onModuleInit() { this.vendors.keptBy(this); }
 */
@Injectable()
export class WeddingVendors implements KeepsWeddingVendors {
  private keeper: KeepsWeddingVendors | null = null;

  keptBy(keeper: KeepsWeddingVendors): void {
    this.keeper = keeper;
  }

  hold(at: VendorAt, tx: Prisma.TransactionClient): Promise<VendorOnWedding | null> {
    return this.kept().hold(at, tx);
  }

  contractMoved(at: VendorAt, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    return this.kept().contractMoved(at, actorId, tx);
  }

  tellSigned(projectId: string, actorId: string): Promise<void> {
    return this.kept().tellSigned(projectId, actorId);
  }

  private kept(): KeepsWeddingVendors {
    if (this.keeper === null) throw errors.notFound();
    return this.keeper;
  }
}
