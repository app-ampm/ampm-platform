import { Injectable } from "@nestjs/common";
import { errors, type DocumentLinkView } from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import type { DocumentOwner } from "../../documents/documents.repository.js";
import { DocumentsService } from "../../documents/documents.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import type { HeldBudget } from "../budget-writes.service.js";
import { ContractsRepository, type ContractRow } from "./contracts.repository.js";
import { ContractsService, type ContractAt } from "./contracts.service.js";

const ownerOf = ({ id }: ContractRow): DocumentOwner => ({ ownerType: "contract", ownerId: id });

/** The paper of a contract that is over is the record of it. */
function assertTakesPaper({ status }: ContractRow): void {
  if (status !== "completed" && status !== "terminated") return;
  throw errors.conflict("This contract is over, so its paper stays as it is");
}

/**
 * The paper of a contract (D-324): the draft of it, and then the signed one, each the next version of the last,
 * so nothing that was attached is lost. It is opened through a 15-minute link by whoever reads that kind of
 * contract. One with a hotel or a vendor is filed under its wedding alone and never under the client's account.
 */
@Injectable()
export class ContractFiles {
  constructor(
    private readonly service: ContractsService,
    private readonly contracts: ContractsRepository,
    private readonly records: WeddingRecords,
    private readonly documents: DocumentsService,
  ) {}

  async attach(
    principal: Principal,
    access: Access,
    at: ContractAt,
    bytes: Buffer,
  ): Promise<ContractRow> {
    const { projectId } = at;
    await this.records.requireOpen(principal, access, projectId);
    const contract = await this.service.require(principal, "update", at);
    assertTakesPaper(contract);
    const actorId = staffId(principal);
    await this.documents.store(
      {
        owner: ownerOf(contract),
        accountId: contract.partyType === "client" ? contract.project.account.id : null,
        projectId,
        documentType: "contract",
        title: contract.title,
        bytes,
        previousVersionId: contract.documentId,
      },
      actorId,
      ({ id }, tx) => this.pointAt({ projectId, tx }, contract, id, actorId),
    );
    return this.service.require(principal, "update", at);
  }

  async link(principal: Principal, access: Access, at: ContractAt): Promise<DocumentLinkView> {
    await this.records.require(principal, access, at.projectId);
    const contract = await this.service.require(principal, "read", at);
    if (contract.documentId === null) throw errors.notFound("This contract has no paper yet");
    return this.documents.mintLink(contract.documentId, ownerOf(contract), staffId(principal));
  }

  /** Inside the document's own change: the contract moves to it, if nobody attached another meanwhile. */
  private async pointAt(
    held: HeldBudget,
    contract: ContractRow,
    documentId: string,
    actorId: string,
  ): Promise<void> {
    await this.records.hold(held.projectId, held.tx);
    const now = await this.service.again(held, contract);
    assertTakesPaper(now);
    if (now.documentId !== contract.documentId) {
      throw errors.conflict("Somebody attached another paper a moment ago. Look again");
    }
    await this.contracts.update(contract.id, { documentId }, actorId, held.tx);
    const before = { documentId: contract.documentId };
    await this.service.record(held, {
      action: "update",
      entityId: contract.id,
      before,
      after: { documentId },
    });
  }
}
