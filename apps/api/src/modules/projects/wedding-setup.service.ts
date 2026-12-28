import { Injectable } from "@nestjs/common";
import {
  errors,
  type WeddingAccountOptionList,
  type WeddingAccountSetup,
  type WeddingLeadOptionList,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { isoDay } from "../../db/stored-times.js";
import { PrincipalService } from "../../policy/principal.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { ClientRecords } from "./client-records.service.js";
import { clientsOf } from "./clients-of.js";
import { WeddingAccountsRepository } from "./wedding-accounts.repository.js";
import { LEAD_KEY } from "./wedding-checks.service.js";

/**
 * What the create screen (TW-31) asks before a wedding exists: which client, who can lead it, and which of
 * the client's records it would take with it. Read by whoever may create a wedding, of the clients they may make
 * one for, and no more than that needs: names and statuses, never a contact, a note, a fee or an amount.
 */
@Injectable()
export class WeddingSetupService {
  constructor(
    private readonly accounts: WeddingAccountsRepository,
    private readonly records: ClientRecords,
    private readonly principals: PrincipalService,
  ) {}

  async searchAccounts(
    principal: Principal,
    access: Access,
    words: string,
  ): Promise<WeddingAccountOptionList> {
    return { items: await this.accounts.search(words, clientsOf(principal, access)) };
  }

  async leads(): Promise<WeddingLeadOptionList> {
    return { items: await this.principals.staffHoldingAnywhere(LEAD_KEY) };
  }

  /** One client's rough dates and unlinked records; 404 for an account they can make no wedding for. */
  async forAccount(
    principal: Principal,
    access: Access,
    accountId: string,
  ): Promise<WeddingAccountSetup> {
    const account = await this.accounts.find(accountId, clientsOf(principal, access));
    if (!account) throw errors.notFound();
    const { id, name, tentativeDateFrom, tentativeDateTo } = account;
    return {
      account: { id, name },
      tentativeDateFrom: tentativeDateFrom ? isoDay(tentativeDateFrom) : null,
      tentativeDateTo: tentativeDateTo ? isoDay(tentativeDateTo) : null,
      ...(await this.records.unlinked(accountId)),
    };
  }
}
