import { Injectable } from "@nestjs/common";
import {
  errors,
  type WeddingAccountOptionList,
  type WeddingAccountSetup,
  type WeddingLeadOptionList,
} from "@ampm/core";

import { PrincipalService } from "../../policy/principal.service.js";
import { EnquiryLinks } from "../consultancy/enquiry-links.service.js";
import { AgreementLinks } from "../crm/service-agreements/agreement-links.service.js";
import { SavedHotelLinks } from "../hotels/saved-hotel-links.service.js";
import { WeddingAccountsRepository } from "./wedding-accounts.repository.js";
import { LEAD_KEY } from "./wedding-checks.service.js";
import { isoDay } from "./wedding-projects.view.js";

/**
 * What the create screen (TW-31) asks before a wedding exists: which client, who can lead it, and which of
 * the client's records it would take with it. Read by whoever may create a wedding, and no more than that
 * needs: names and statuses, never a contact, a note, a fee or an amount.
 */
@Injectable()
export class WeddingSetupService {
  constructor(
    private readonly accounts: WeddingAccountsRepository,
    private readonly savedHotels: SavedHotelLinks,
    private readonly enquiries: EnquiryLinks,
    private readonly agreements: AgreementLinks,
    private readonly principals: PrincipalService,
  ) {}

  async searchAccounts(words: string): Promise<WeddingAccountOptionList> {
    return { items: await this.accounts.search(words) };
  }

  async leads(): Promise<WeddingLeadOptionList> {
    return { items: await this.principals.staffHoldingAnywhere(LEAD_KEY) };
  }

  /** One client's rough dates and unlinked records; 404 for an account no wedding can be made for. */
  async forAccount(accountId: string): Promise<WeddingAccountSetup> {
    const account = await this.accounts.find(accountId);
    if (!account) throw errors.notFound();
    const [savedHotels, enquiries, serviceAgreements] = await Promise.all([
      this.savedHotels.unlinked(accountId),
      this.enquiries.unlinked(accountId),
      this.agreements.unlinked(accountId),
    ]);
    const { id, name, tentativeDateFrom, tentativeDateTo } = account;
    return {
      account: { id, name },
      tentativeDateFrom: tentativeDateFrom ? isoDay(tentativeDateFrom) : null,
      tentativeDateTo: tentativeDateTo ? isoDay(tentativeDateTo) : null,
      savedHotels,
      enquiries,
      serviceAgreements,
    };
  }
}
