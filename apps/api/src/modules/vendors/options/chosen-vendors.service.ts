import { Injectable } from "@nestjs/common";
import { errors, isVendorGoingAhead, type WeddingProduction } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import { VendorOptionsRepository } from "./vendor-options.repository.js";

/** The vendors a family has chosen, whom something of the day may stand for (phase 4). */
@Injectable()
export class ChosenVendors {
  constructor(private readonly options: VendorOptionsRepository) {}

  /** By name, with what each is there for. */
  async on(
    projectId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<WeddingProduction["vendors"]> {
    const options = await this.options.list(projectId, tx);
    return options
      .filter(({ status }) => isVendorGoingAhead(status))
      .map(({ id, vendor, category }) => ({
        optionId: id,
        name: vendor.name,
        category: category.name,
      }));
  }

  /** Refuses, on its field, a vendor the family has not chosen. */
  async assertOne(
    projectId: string,
    optionId: string | null | undefined,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (!optionId) return;
    const option = await this.options.find(projectId, optionId, tx);
    if (option && isVendorGoingAhead(option.status)) return;
    const message = "Choose a vendor the family has chosen";
    throw errors.validation([{ path: "vendorOptionId", message }]);
  }
}
