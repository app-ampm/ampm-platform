import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type { ContactPreference, Prisma } from "../../../generated/prisma/client.js";

/** The wedding details an account holds (D-218), with the couple naming its patch needs. */
export interface WeddingRow {
  readonly name: string;
  readonly coupleNames: string | null;
  readonly brideName: string | null;
  readonly groomName: string | null;
  readonly preferredLocations: string | null;
  readonly tentativeDateFrom: Date | null;
  readonly tentativeDateTo: Date | null;
  readonly contactPreference: ContactPreference | null;
  readonly weddingDetailsAt: Date | null;
}

/** What the enquiry the account came from already said, to fill the step before it is confirmed. */
export interface LeadWedding {
  readonly tentativeDateFrom: Date | null;
  readonly tentativeDateTo: Date | null;
  readonly contactPreference: ContactPreference | null;
  readonly destinationText: string | null;
}

export interface WeddingPatch {
  readonly name?: string;
  readonly coupleNames?: string | null;
  readonly brideName?: string | null;
  readonly groomName?: string | null;
  readonly preferredLocations?: string | null;
  readonly tentativeDateFrom?: Date | null;
  readonly tentativeDateTo?: Date | null;
  readonly contactPreference?: ContactPreference | null;
  readonly weddingDetailsAt?: Date;
}

const WEDDING_FIELDS = {
  name: true,
  coupleNames: true,
  brideName: true,
  groomName: true,
  preferredLocations: true,
  tentativeDateFrom: true,
  tentativeDateTo: true,
  contactPreference: true,
  weddingDetailsAt: true,
} as const;

const LEAD_FIELDS = {
  tentativeDateFrom: true,
  tentativeDateTo: true,
  contactPreference: true,
  destinationText: true,
} as const;

/** The client's own wedding details on their account (CP-11, Q2, D-218); one account, soft deletes out. */
@Injectable()
export class PortalWeddingRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(accountId: string): Promise<{ row: WeddingRow; lead: LeadWedding | null } | null> {
    const account = await this.prisma.clientAccount.findFirst({
      where: { id: accountId, deletedAt: null },
      select: { ...WEDDING_FIELDS, lead: { select: LEAD_FIELDS } },
    });
    if (!account) return null;
    const { lead, ...row } = account;
    return { row, lead };
  }

  async save(
    accountId: string,
    patch: WeddingPatch,
    actorId: string,
    client: Prisma.TransactionClient,
  ): Promise<void> {
    await client.clientAccount.update({
      where: { id: accountId },
      data: { ...patch, updatedBy: actorId },
    });
  }
}
