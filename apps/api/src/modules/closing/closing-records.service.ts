import { Injectable } from "@nestjs/common";
import { closingOpen, isGuestListOn, type ClosingKey } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { ConfigService } from "../admin/config/config.service.js";
import { FinalAccounts } from "../final-account/final-account.service.js";
import { LostPropertyBoard } from "../lost-property/lost-property-board.service.js";
import { Departures } from "../travel/departures/departures.service.js";
import { ChosenVendors } from "../vendors/options/chosen-vendors.service.js";

/** What is still open of each item, in a sentence that names it; null where nothing is. */
export type StillOpen = Readonly<Record<ClosingKey, string | null>>;

/**
 * What the wedding's records say of its closing (AC-15.1 to AC-15.4, D-427), asked of the modules that keep them. For the
 * photos and the feedback there is no record to ask: whoever runs the wedding knows.
 */
@Injectable()
export class ClosingRecords {
  constructor(
    private readonly departures: Departures,
    private readonly lost: LostPropertyBoard,
    private readonly vendors: ChosenVendors,
    private readonly accounts: FinalAccounts,
    private readonly config: ConfigService,
  ) {}

  async open(projectId: string, tx?: Prisma.TransactionClient): Promise<StillOpen> {
    const [here, lost, vendors, money] = await Promise.all([
      this.stillHere(projectId, tx),
      this.lost.stillOpen(projectId, tx),
      this.vendors.on(projectId, tx),
      this.accounts.forClosing(projectId, tx),
    ]);
    // One vendor may be there for two kinds of work.
    const working = [...new Set(vendors.map(({ name }) => name))];
    const unpaid = money.unpaid.map(({ supplier, number }) => `${supplier}’s bill ${number}`);
    const unasked = money.missing.milestones.map(({ name }) => `“${name}”`);
    return {
      departures: closingOpen("departures", here),
      lost_and_found: closingOpen("lost_and_found", lost),
      vendors_finished: closingOpen("vendors_finished", working),
      vendors_paid: closingOpen("vendors_paid", unpaid),
      last_invoice: closingOpen("last_invoice", unasked),
      final_account: money.waitsFor,
      photos_delivered: null,
      feedback_asked: null,
    };
  }

  /** Nobody is waited for whose departure the team has no page to say it on. */
  private async stillHere(
    projectId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<readonly string[]> {
    const flags = await this.config.get("feature.flags");
    return isGuestListOn(flags) ? this.departures.stillHere(projectId, tx) : [];
  }
}
