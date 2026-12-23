import { Injectable } from "@nestjs/common";
import {
  canVendorInvoice,
  errors,
  isVendorGoingAhead,
  type ContractSupplier,
  type VendorAssignmentStatus,
} from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { WeddingVendors } from "./wedding-vendors.js";

/** Who a contract or an invoice is with, in the columns both keep it in. */
export interface SupplierColumns {
  readonly hotelId: string | null;
  readonly vendorAssignmentId: string | null;
  /** The vendor as the paper names it, whether or not it is one of the wedding's. */
  readonly vendorName: string | null;
}

/** The two papers AMPM has with a hotel or a vendor. */
type Paper = "contract" | "invoice";

const MAY_BE_ON: Readonly<Record<Paper, (status: VendorAssignmentStatus) => boolean>> = {
  contract: isVendorGoingAhead,
  invoice: canVendorInvoice,
};

const REFUSAL: Readonly<Record<Paper, string>> = {
  contract: "Choose a vendor the family has chosen, and that is still on the wedding",
  invoice: "Choose a vendor the family has chosen",
};

/**
 * Who a contract or an invoice of a wedding is with (D-324, D-325, D-335): one of its hotels, one of the vendors its
 * family chose, or somebody on no list, by name. A paper that already names them keeps them as it has them.
 */
@Injectable()
export class PaperSuppliers {
  constructor(
    private readonly records: WeddingRecords,
    private readonly vendors: WeddingVendors,
  ) {}

  async columnsOf(
    paper: Paper,
    supplier: ContractSupplier,
    on: { readonly projectId: string; readonly tx: Prisma.TransactionClient },
    stored?: SupplierColumns,
  ): Promise<SupplierColumns> {
    if (supplier.party === "hotel") {
      if (supplier.hotelId !== stored?.hotelId) await this.assertHotel(on, supplier.hotelId);
      return { hotelId: supplier.hotelId, vendorAssignmentId: null, vendorName: null };
    }
    if ("name" in supplier) {
      return { hotelId: null, vendorAssignmentId: null, vendorName: supplier.name };
    }
    const { optionId } = supplier;
    const isKept = optionId === stored?.vendorAssignmentId;
    const vendorName = isKept ? stored.vendorName : await this.nameOf(paper, optionId, on);
    return { hotelId: null, vendorAssignmentId: optionId, vendorName };
  }

  private async nameOf(
    paper: Paper,
    optionId: string,
    { projectId, tx }: { readonly projectId: string; readonly tx: Prisma.TransactionClient },
  ): Promise<string> {
    const vendor = await this.vendors.hold({ projectId, optionId }, tx);
    if (vendor && MAY_BE_ON[paper](vendor.status)) return vendor.name;
    throw errors.validation([{ path: "supplier.optionId", message: REFUSAL[paper] }]);
  }

  private async assertHotel(
    { projectId, tx }: { readonly projectId: string; readonly tx: Prisma.TransactionClient },
    hotelId: string,
  ): Promise<void> {
    if (await this.records.hasHotel(projectId, hotelId, tx)) return;
    const message = "Choose one of this wedding’s hotels";
    throw errors.validation([{ path: "supplier.hotelId", message }]);
  }
}
