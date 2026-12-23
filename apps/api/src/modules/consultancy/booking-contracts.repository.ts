import { Injectable } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";
import { STAFF_VISIBLE_ENQUIRY } from "./enquiries.repository.js";

const STEP_SELECT = {
  id: true,
  enquiryId: true,
  milestoneType: true,
  status: true,
  contractId: true,
  documentId: true,
} as const satisfies Prisma.BookingMilestoneSelect;

/** An enquiry's "Contract signed" step, as a contract finds it. */
export type ContractStep = Prisma.BookingMilestoneGetPayload<{ select: typeof STEP_SELECT }>;

const SIGNED = { milestoneType: "contract_signed", deletedAt: null } as const;

/** The queries behind `BookingContracts`: always inside the transaction that changes the contract. */
@Injectable()
export class BookingContractsRepository {
  /** The enquiry about this hotel that the wedding still has open. There is one at most (AC-26). */
  async openEnquiry(
    projectId: string,
    hotelId: string,
    tx: Prisma.TransactionClient,
  ): Promise<string | null> {
    const row = await tx.hotelEnquiry.findFirst({
      where: {
        AND: [STAFF_VISIBLE_ENQUIRY],
        projectId,
        hotelId,
        status: { not: "closed" },
        deletedAt: null,
      },
      select: { id: true },
    });
    return row?.id ?? null;
  }

  /** The wedding a live enquiry is on; null once it is closed, or gone. */
  async projectOf(enquiryId: string, tx: Prisma.TransactionClient): Promise<string | null> {
    const row = await tx.hotelEnquiry.findFirst({
      where: { id: enquiryId, status: { not: "closed" }, deletedAt: null },
      select: { projectId: true },
    });
    return row?.projectId ?? null;
  }

  /** The enquiry's "Contract signed" steps that were not called off, the newest first. */
  steps(enquiryId: string, tx: Prisma.TransactionClient): Promise<ContractStep[]> {
    return tx.bookingMilestone.findMany({
      where: { ...SIGNED, enquiryId, status: { not: "cancelled" } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: STEP_SELECT,
    });
  }

  /** The steps this contract made done. */
  doneBy(contractId: string, tx: Prisma.TransactionClient): Promise<ContractStep[]> {
    return tx.bookingMilestone.findMany({
      where: { ...SIGNED, contractId, status: "done" },
      select: STEP_SELECT,
    });
  }

  create(
    step: Pick<
      Prisma.BookingMilestoneUncheckedCreateInput,
      "enquiryId" | "projectId" | "contractId" | "completedAt" | "createdBy"
    >,
    tx: Prisma.TransactionClient,
  ): Promise<ContractStep> {
    return tx.bookingMilestone.create({
      data: { ...step, milestoneType: "contract_signed", status: "done" },
      select: STEP_SELECT,
    });
  }

  update(
    id: string,
    patch: Pick<
      Prisma.BookingMilestoneUncheckedUpdateInput,
      "status" | "contractId" | "completedAt" | "updatedBy"
    >,
    tx: Prisma.TransactionClient,
  ): Promise<ContractStep> {
    return tx.bookingMilestone.update({ where: { id }, data: patch, select: STEP_SELECT });
  }
}
