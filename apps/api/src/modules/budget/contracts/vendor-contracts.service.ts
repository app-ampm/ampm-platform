import { Injectable } from "@nestjs/common";
import {
  errors,
  isContractSigned,
  SIGNED_CONTRACT_STATUSES,
  type VendorPaperStanding,
} from "@ampm/core";

import { Prisma } from "../../../generated/prisma/client.js";
import { ContractMoves } from "./contract-moves.service.js";
import { ContractsRepository } from "./contracts.repository.js";

/** What AMPM has on paper with a vendor for one wedding. RESTRICTED-FINANCE. */
export interface VendorPaper {
  readonly standing: VendorPaperStanding;
  /** What the signed ones come to; null while none is signed. */
  readonly cost: Prisma.Decimal | null;
}

export const NO_PAPER: VendorPaper = { standing: "none", cost: null };

const NO_LONGER = "They are off the wedding";

/**
 * AMPM's contracts with the vendors of a wedding, as whoever keeps those vendors asks about them (D-335): whether one
 * is signed, what they come to, and the end of what was never signed when a vendor comes off the wedding.
 */
@Injectable()
export class VendorContracts {
  constructor(
    private readonly contracts: ContractsRepository,
    private readonly moves: ContractMoves,
  ) {}

  async isSigned(optionId: string, tx: Prisma.TransactionClient): Promise<boolean> {
    const statuses = [...SIGNED_CONTRACT_STATUSES];
    return (await this.contracts.withVendors([optionId], statuses, tx)).length > 0;
  }

  /** The paper with each of these vendors; one with none is not in the answer. */
  async papers(optionIds: readonly string[]): Promise<ReadonlyMap<string, VendorPaper>> {
    const statuses = ["draft", "sent", ...SIGNED_CONTRACT_STATUSES] as const;
    const papers = new Map<string, VendorPaper>();
    for (const row of await this.contracts.withVendors(optionIds, [...statuses])) {
      if (row.vendorAssignmentId === null) continue;
      const cost = papers.get(row.vendorAssignmentId)?.cost ?? null;
      const total = isContractSigned(row.status) ? row.amount.plus(cost ?? 0) : cost;
      const standing = total === null ? "unsigned" : "signed";
      papers.set(row.vendorAssignmentId, { standing, cost: total });
    }
    return papers;
  }

  /** Ends the contracts with a vendor that comes off the wedding. A signed one is ended first, by a person (409). */
  async endWith(optionId: string, actorId: string, tx: Prisma.TransactionClient): Promise<void> {
    if (await this.isSigned(optionId, tx)) {
      throw errors.conflict("There is a signed contract with them. End it first");
    }
    const unsigned = await this.contracts.withVendors([optionId], ["draft", "sent"], tx);
    for (const { id, projectId } of unsigned) {
      const contract = await this.contracts.find(projectId, id, ["vendor"], tx);
      if (contract) await this.moves.terminate({ projectId, tx }, contract, NO_LONGER, actorId);
    }
  }
}
