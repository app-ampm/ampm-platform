import { Injectable } from "@nestjs/common";
import { contractReach } from "@ampm/policy";

import { toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import type { WeddingPaper, WeddingPaperSource } from "../../documents/wedding-papers.js";
import { ContractsRepository, type ContractRow } from "./contracts.repository.js";

/** AMPM's own contract with the client is theirs to read once it is sent; one with a hotel or a vendor never is (A-4). */
const isWithFamily = ({ partyType, status }: ContractRow): boolean =>
  partyType === "client" && status !== "draft";

function toPaper(row: ContractRow): WeddingPaper[] {
  if (row.documentId === null) return [];
  return [
    {
      documentId: row.documentId,
      owner: { ownerType: "contract", ownerId: row.id },
      source: "contract",
      about: row.hotel?.name ?? row.vendorName,
      isWithFamily: isWithFamily(row),
      asks: null,
    },
  ];
}

/** The papers of a wedding's contracts, for the list of its files (D-339). */
@Injectable()
export class ContractPapers implements WeddingPaperSource {
  constructor(private readonly contracts: ContractsRepository) {}

  async forTeam(principal: Principal, projectId: string): Promise<readonly WeddingPaper[]> {
    const parties = contractReach(toPolicyPrincipal(principal), "read", projectId);
    return (await this.contracts.list(projectId, parties)).flatMap(toPaper);
  }

  async forFamily(projectId: string): Promise<readonly WeddingPaper[]> {
    const rows = await this.contracts.list(projectId, ["client"]);
    return rows.filter(isWithFamily).flatMap(toPaper);
  }
}
