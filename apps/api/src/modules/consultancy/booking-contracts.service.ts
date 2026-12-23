import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";
import { AuditService } from "../../policy/audit.service.js";
import { BookingContractsRepository, type ContractStep } from "./booking-contracts.repository.js";
import { BookingNotices } from "./booking-notices.js";

/** A wedding's contract with a hotel, signed. */
export interface SignedContract {
  readonly contractId: string;
  readonly enquiryId: string;
  /** The day the last side signed. */
  readonly signedAt: Date;
}

const isOpen = ({ status }: ContractStep): boolean => status === "pending" || status === "overdue";

/**
 * What a wedding's contract with a hotel does to its enquiry (D-324): signing it makes the "Contract signed"
 * step done, which is half of what the enquiry's confirmation waits for (AC-05.6), and ending it takes that
 * step back. The contracts module calls it inside its own change, so the two are never apart. An enquiry on no
 * wedding keeps the signed paper on the step itself (D-132), as before.
 */
@Injectable()
export class BookingContracts {
  constructor(
    private readonly steps: BookingContractsRepository,
    private readonly notices: BookingNotices,
    private readonly audit: AuditService,
  ) {}

  /** The enquiry a contract with this hotel is about: the one the wedding still has open with it. */
  enquiryWith(
    projectId: string,
    hotelId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string | null> {
    return this.steps.openEnquiry(projectId, hotelId, tx);
  }

  /**
   * Makes the enquiry's step done by this contract, adding one if AMPM had none. Answers the step to tell the
   * client of (`tell`), or null when nothing new happened: the enquiry is over, or its step was done already.
   */
  async signed(
    { contractId, enquiryId, signedAt }: SignedContract,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<ContractStep | null> {
    const projectId = await this.steps.projectOf(enquiryId, tx);
    if (projectId === null) return null;
    const steps = await this.steps.steps(enquiryId, tx);
    const waiting = steps.find(isOpen);
    const done = { contractId, completedAt: signedAt };
    if (waiting) {
      const patch = { ...done, status: "done", updatedBy: actorId } as const;
      const step = await this.steps.update(waiting.id, patch, tx);
      await this.record(waiting, step, tx);
      return step;
    }
    const [already] = steps;
    if (!already) {
      const step = await this.steps.create(
        { ...done, enquiryId, projectId, createdBy: actorId },
        tx,
      );
      await this.record(null, step, tx);
      return step;
    }
    // Done with the paper on the step itself: from now on the contract stands behind it as well.
    if (already.contractId === null) {
      const step = await this.steps.update(already.id, { contractId, updatedBy: actorId }, tx);
      await this.record(already, step, tx);
    }
    return null;
  }

  /**
   * The contract is over. Its step rests on another one with the hotel that still stands (`standing`), or on
   * the signed paper it carries itself; one with neither is called off.
   */
  async ended(
    contractId: string,
    standing: string | null,
    actorId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    for (const step of await this.steps.doneBy(contractId, tx)) {
      const isHeldUp = standing !== null || step.documentId !== null;
      const patch = isHeldUp
        ? { contractId: standing }
        : ({ status: "cancelled", completedAt: null } as const);
      const changed = await this.steps.update(step.id, { ...patch, updatedBy: actorId }, tx);
      await this.record(step, changed, tx);
    }
  }

  /** Tells the client their booking moved on, once the change is saved. */
  async tell(step: ContractStep | null): Promise<void> {
    if (step) await this.notices.step(step, "done");
  }

  private async record(
    before: ContractStep | null,
    after: ContractStep,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const image = ({ status, contractId }: ContractStep) => ({ status, contractId });
    await this.audit.record(
      {
        action: before ? "update" : "create",
        entityType: "booking_milestone",
        entityId: after.id,
        before: before ? image(before) : {},
        after: before ? image(after) : { ...image(after), enquiryId: after.enquiryId },
      },
      tx,
    );
  }
}
