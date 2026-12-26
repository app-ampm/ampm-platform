import { Injectable } from "@nestjs/common";

import {
  type GuestErasure,
  GuestRecord,
  type Held,
  type HeldGuest,
} from "../../common/guest-record.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { IdentityErasure } from "./identity-erasure.service.js";

/**
 * A guest's identity documents (D-394): `identity_documents`. RESTRICTED-IDENTITY goes into no file, so the one a guest
 * is given says no more than that there is one. Erased goes every one AMPM still has of them, those that another took
 * the place of too, with its file; that it was there, its kind and who agreed to its deletion stay.
 */
@Injectable()
export class IdentityRecord extends GuestRecord {
  constructor(
    private readonly prisma: PrismaService,
    private readonly erasure: IdentityErasure,
  ) {
    super();
  }

  async held({ projectId, guestId }: HeldGuest): Promise<Held> {
    const where = { projectId, guestId, erasedAt: null };
    const count = await this.prisma.identityDocument.count({ where });
    const apart = count === 0 ? [] : ["your identity document, which is sealed apart"];
    return { parts: [], apart };
  }

  async erase(
    { projectId, people, by, at }: GuestErasure,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const guestId = { in: people.map((person) => person.guestId) };
    await this.erasure.erase({ projectId, guestId }, { by, at }, tx);
  }
}
