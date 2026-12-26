import { Injectable } from "@nestjs/common";
import { errors, type ClosingStatementStanding, type DocumentLinkView } from "@ampm/core";

import type { Principal } from "../../policy/principal.types.js";
import { ClientWeddingsService } from "../projects/client-weddings.service.js";
import { ClosingStatements } from "../wedding-payments/statement/closing-statements.service.js";
import { FinalAccountRepository } from "./final-account.repository.js";

/**
 * The closing statement as a wedding's own family gets it (D-426): there once AMPM has approved the final account, of which
 * they are told nothing else. Anyone else, a demo prospect too, gets the 404 of a page that is not there.
 */
@Injectable()
export class FamilyClosing {
  constructor(
    private readonly weddings: ClientWeddingsService,
    private readonly accounts: FinalAccountRepository,
    private readonly statements: ClosingStatements,
  ) {}

  async standing(principal: Principal, projectId: string): Promise<ClosingStatementStanding> {
    await this.requireOwn(principal, projectId);
    return { isReady: await this.isReady(projectId) };
  }

  async link(principal: Principal, projectId: string): Promise<DocumentLinkView> {
    const { userId, ...wedding } = await this.requireOwn(principal, projectId);
    if (!(await this.isReady(projectId))) throw errors.notFound();
    return this.statements.link(wedding, userId);
  }

  private async isReady(projectId: string): Promise<boolean> {
    return (await this.accounts.find(projectId))?.status === "approved";
  }

  private async requireOwn(principal: Principal, projectId: string) {
    if (principal.type !== "client") throw errors.notFound();
    const { id, name, code } = await this.weddings.requireOwn(principal, projectId);
    return { id, name, code, userId: principal.userId };
  }
}
