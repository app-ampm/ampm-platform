import { Injectable } from "@nestjs/common";
import { errors, type VendorStatus } from "@ampm/core";

import type { Prisma } from "../../../generated/prisma/client.js";
import { WeddingApprovers } from "../../../policy/wedding-approvers.js";
import { WeddingFunctionsRepository } from "../../functions/wedding-functions.repository.js";
import { VendorCategoriesService } from "../vendor-categories.service.js";
import { VendorStatusRepository } from "../vendor-status.repository.js";
import { VendorsRepository } from "../vendors.repository.js";
import {
  VendorOptionsRepository,
  type NewOption,
  type VendorOptionRow,
} from "./vendor-options.repository.js";

type Tx = Prisma.TransactionClient;

/** AMPM puts neither of these on a wedding (data-model §10). */
const NOT_OFFERED: readonly VendorStatus[] = ["inactive", "blacklisted"];

const isOffList = (status: VendorStatus): boolean => NOT_OFFERED.includes(status);

/**
 * What must be so before a vendor is offered to a wedding, and before the family is shown it (D-330). Whether it is
 * free is not among them: that is a warning (AC-08.3).
 */
@Injectable()
export class VendorOptionChecks {
  constructor(
    private readonly functions: WeddingFunctionsRepository,
    private readonly categories: VendorCategoriesService,
    private readonly vendors: VendorsRepository,
    private readonly statuses: VendorStatusRepository,
    private readonly options: VendorOptionsRepository,
    private readonly approvers: WeddingApprovers,
  ) {}

  /** One of the wedding's own functions that goes ahead; none is the whole wedding. */
  async assertFunction(projectId: string, functionId: string | null, tx: Tx): Promise<void> {
    if (functionId === null) return;
    const row = await this.functions.find(projectId, functionId, tx);
    const refuse = (message: string) => errors.validation([{ path: "functionId", message }]);
    if (!row) throw refuse("Choose one of this wedding’s functions");
    if (row.status === "cancelled") throw refuse("This function is cancelled. Choose another");
  }

  /** Vendors of AMPM's that do this work, that it still uses, and that the wedding does not have for it yet. */
  async assertCanOffer(
    offer: Omit<NewOption, "vendorId">,
    vendorIds: readonly string[],
    tx: Tx,
  ): Promise<void> {
    await this.assertCategory(offer.categoryId, tx);
    // Held, so none is taken off AMPM's list or marked "do not use" while it is being offered.
    const held = await this.statuses.held(vendorIds, tx);
    const rows = await this.vendors.doing(vendorIds, tx);
    const refuse = (message: string) => errors.validation([{ path: "vendorIds", message }]);
    if (held.length < vendorIds.length) throw refuse("Choose vendors from AMPM’s list");
    const offered = await this.options.offered(offer, vendorIds, tx);
    for (const { id, name, status, categoryIds } of rows) {
      if (isOffList(status)) throw refuse(`AMPM doesn’t put ${name} on a wedding now`);
      if (!categoryIds.includes(offer.categoryId)) throw refuse(`${name} doesn’t do this work`);
      if (offered.has(id)) throw errors.conflict(`${name} is offered for this already`);
    }
  }

  /** Somebody of the family can say yes or no to what is sent. */
  async assertSomebodyAnswers(projectId: string): Promise<void> {
    if ((await this.approvers.of([projectId])).length > 0) return;
    throw errors.conflict(
      "Nobody from the family can approve yet. Add them under People on the wedding, then send these.",
    );
  }

  /** An option the family can be shown now. */
  assertReady({ vendor, status, presentedAt, scopeText, weddingFunction }: VendorOptionRow): void {
    const { name } = vendor;
    if (presentedAt !== null) throw errors.conflict(`The family has seen ${name} already`);
    if (status !== "option") throw errors.conflict(`${name} is off the wedding`);
    if (scopeText === null) throw errors.conflict(`Write what ${name} would do first`);
    if (isOffList(vendor.status))
      throw errors.conflict(`AMPM doesn’t put ${name} on a wedding now`);
    if (weddingFunction && (weddingFunction.status === "cancelled" || weddingFunction.deletedAt)) {
      throw errors.conflict(`${weddingFunction.name} is off, so ${name} can’t be sent for it`);
    }
  }

  private async assertCategory(categoryId: string, tx: Tx): Promise<void> {
    if (await this.categories.isInUse(categoryId, tx)) return;
    throw errors.validation([{ path: "categoryId", message: "Choose a category that is in use" }]);
  }
}
