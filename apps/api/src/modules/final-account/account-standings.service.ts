import { Injectable } from "@nestjs/common";
import type { FinalAccountStatus, KeptFigures } from "@ampm/core";

import { FinalAccountRepository } from "./final-account.repository.js";
import { keptOf } from "./final-account.view.js";

export interface AccountStanding {
  readonly status: FinalAccountStatus;
  /** As it was prepared; null while it is a draft. RESTRICTED-FINANCE. */
  readonly kept: KeptFigures | null;
}

export const NO_ACCOUNT: AccountStanding = { status: "draft", kept: null };

/**
 * Where the final accounts of some weddings stand, for the report of what is open (TW-83, D-430). The caller has shown that
 * it reaches those weddings by the report's own right, and passes the figures on to Finance and the Super Admin alone.
 */
@Injectable()
export class AccountStandings {
  constructor(private readonly accounts: FinalAccountRepository) {}

  async on(projectIds: readonly string[]): Promise<ReadonlyMap<string, AccountStanding>> {
    const rows = await this.accounts.ofEach(projectIds);
    return new Map(
      rows.map(({ projectId, ...row }) => [projectId, { status: row.status, kept: keptOf(row) }]),
    );
  }
}
