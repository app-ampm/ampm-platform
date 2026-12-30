import { Injectable } from "@nestjs/common";
import { closingOpen, isGuestListOn, type ClosingKey } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";
import { ConfigService } from "../admin/config/config.service.js";
import { FinalAccounts } from "../final-account/final-account.service.js";
import { LostPropertyBoard } from "../lost-property/lost-property-board.service.js";
import { Departures } from "../travel/departures/departures.service.js";
import { ChosenVendors } from "../vendors/options/chosen-vendors.service.js";

type Named = { readonly id: string; readonly name: string };

/** What is still open of one item. */
export interface OpenOf {
  /** In a sentence that names it; null where nothing is. */
  readonly words: string | null;
  /** Each thing of it, for leave to close is given for these and for nothing that turns up later (D-449). */
  readonly ids: readonly string[];
}

export type StillOpen = Readonly<Record<ClosingKey, OpenOf>>;

const NOTHING: OpenOf = { words: null, ids: [] };

/** One vendor may be there for two kinds of work, and is named once. */
const openOf = (key: Parameters<typeof closingOpen>[0], things: readonly Named[]): OpenOf => ({
  words: closingOpen(key, [...new Set(things.map(({ name }) => name))]),
  ids: things.map(({ id }) => id),
});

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
    const working = vendors.map(({ optionId, name }) => ({ id: optionId, name }));
    const unpaid = money.unpaid.map(({ id, supplier, number }) => ({
      ...{ id, name: `${supplier}’s bill ${number}` },
    }));
    const unasked = money.missing.milestones.map(({ id, name }) => ({ id, name: `“${name}”` }));
    return {
      departures: openOf("departures", here),
      lost_and_found: openOf("lost_and_found", lost),
      vendors_finished: openOf("vendors_finished", working),
      vendors_paid: openOf("vendors_paid", unpaid),
      last_invoice: openOf("last_invoice", unasked),
      // Nobody closes without the account, so it is never left open.
      final_account: { ...NOTHING, words: money.waitsFor },
      photos_delivered: NOTHING,
      feedback_asked: NOTHING,
    };
  }

  /** Nobody is waited for whose departure the team has no page to say it on. */
  private async stillHere(
    projectId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<readonly Named[]> {
    const flags = await this.config.get("feature.flags");
    return isGuestListOn(flags) ? this.departures.stillHere(projectId, tx) : [];
  }
}
