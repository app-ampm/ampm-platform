import { Injectable } from "@nestjs/common";
import { errors, indiaDay, type ContractMoveRequest, type ContractStatus } from "@ampm/core";
import { canMoveContract, hasTransition } from "@ampm/policy";

import type { Access } from "../../../common/request-context.js";
import { storedDay } from "../../../db/stored-times.js";
import { staffId, toPolicyPrincipal, type Principal } from "../../../policy/principal.types.js";
import { BookingContracts } from "../../consultancy/booking-contracts.service.js";
import { BudgetWrites, type HeldBudget } from "../budget-writes.service.js";
import { ContractLines } from "./contract-lines.service.js";
import { ContractsRepository, type ContractRow } from "./contracts.repository.js";
import { ContractsService, type ContractAt } from "./contracts.service.js";
import { WeddingVendors } from "./wedding-vendors.js";

type Step = Awaited<ReturnType<BookingContracts["signed"]>>;
type Signing = Extract<ContractMoveRequest, { to: "signed" }>;

/** What a move writes on a contract. */
interface ContractStep {
  readonly status: ContractStatus;
  readonly signedAt?: string;
  readonly endReason?: string;
}

/** Why a contract that stands here does not go there. */
const STANDS: Readonly<Record<ContractStatus, string>> = {
  draft: "This contract isn’t signed yet",
  sent: "This contract isn’t signed yet",
  signed: "This contract is signed already",
  active: "This contract is under way already",
  completed: "This contract is finished",
  terminated: "This contract was ended",
};

/**
 * Where a contract stands, and what that does (D-324, permission-matrix §7). Signing one needs the signed paper
 * and its day; one with a hotel or a vendor then commits the budget lines it pays for, and one with a hotel
 * makes the "Contract signed" step of its enquiry done. Ending one says why, and undoes both. One with a vendor of
 * the wedding also moves that vendor on, or back (D-335).
 */
@Injectable()
export class ContractMoves {
  constructor(
    private readonly writes: BudgetWrites,
    private readonly service: ContractsService,
    private readonly contracts: ContractsRepository,
    private readonly lines: ContractLines,
    private readonly bookings: BookingContracts,
    private readonly vendors: WeddingVendors,
  ) {}

  async move(
    principal: Principal,
    access: Access,
    at: ContractAt,
    request: ContractMoveRequest,
  ): Promise<ContractRow> {
    const actorId = staffId(principal);
    const { row, step } = await this.writes.on(principal, access, at.projectId, async (held) => {
      const from = await this.service.require(principal, "update", at, held.tx);
      assertMove(principal, from, request.to);
      const signed = request.to === "signed" ? await this.sign(held, from, request, actorId) : null;
      if (request.to === "terminated") {
        await this.terminate(held, from, request.reason, actorId);
      } else {
        await this.keep(held, from, patchOf(request), actorId);
      }
      const { vendorAssignmentId: optionId } = from;
      if (optionId !== null && (request.to === "signed" || request.to === "terminated")) {
        await this.vendors.contractMoved({ projectId: at.projectId, optionId }, actorId, held.tx);
      }
      return { row: await this.service.again(held, from), step: signed };
    });
    await this.bookings.tell(step);
    if (request.to === "signed" && row.vendorAssignmentId !== null) {
      await this.vendors.tellSigned(row.projectId, actorId);
    }
    return row;
  }

  /** Ends a contract, with why, and lets go of all it bound: the person's move, or what follows from another one. */
  async terminate(
    held: HeldBudget,
    contract: ContractRow,
    endReason: string,
    actorId: string,
  ): Promise<void> {
    await this.end(held, contract, actorId);
    await this.keep(held, contract, { status: "terminated", endReason }, actorId);
  }

  private async keep(
    held: HeldBudget,
    { id, status }: ContractRow,
    after: ContractStep,
    actorId: string,
  ): Promise<void> {
    await this.contracts.update(id, after, actorId, held.tx);
    await this.service.record(held, { action: "update", entityId: id, before: { status }, after });
  }

  private async sign(
    held: HeldBudget,
    contract: ContractRow,
    { signedAt }: Signing,
    actorId: string,
  ): Promise<Step> {
    if (contract.documentId === null) {
      throw errors.conflict("Attach the signed contract first, and then mark it signed");
    }
    if (signedAt > indiaDay(new Date())) {
      const message = "The day it was signed can’t be still to come";
      throw errors.validation([{ path: "signedAt", message }]);
    }
    await this.lines.commit(held, contract, actorId);
    const { projectId, tx } = held;
    const { id: contractId, hotelId } = contract;
    if (hotelId === null) return null;
    // An enquiry that joined the wedding after the contract was written is found now.
    const enquiryId =
      contract.hotelEnquiryId ?? (await this.bookings.enquiryWith(projectId, hotelId, tx));
    if (enquiryId === null) return null;
    await this.contracts.update(contractId, { hotelEnquiryId: enquiryId }, actorId, tx);
    const signing = { contractId, enquiryId, signedAt: storedDay(signedAt) };
    return this.bookings.signed(signing, actorId, tx);
  }

  private async end(held: HeldBudget, contract: ContractRow, actorId: string): Promise<void> {
    await this.lines.release(held, contract, actorId);
    const { id, hotelEnquiryId } = contract;
    if (hotelEnquiryId === null) return;
    const standing = await this.contracts.alsoSigned(hotelEnquiryId, id, held.tx);
    await this.bookings.ended(id, standing, actorId, held.tx);
  }
}

function assertMove(principal: Principal, contract: ContractRow, to: ContractStatus): void {
  const { status: from, projectId, partyType: party } = contract;
  if (!hasTransition("contract", from, to)) throw errors.conflict(STANDS[from]);
  if (!canMoveContract(toPolicyPrincipal(principal), { projectId, party }, from, to)) {
    throw errors.forbidden();
  }
}

const patchOf = (request: Exclude<ContractMoveRequest, { to: "terminated" }>): ContractStep =>
  request.to === "signed"
    ? { status: request.to, signedAt: request.signedAt }
    : { status: request.to };
