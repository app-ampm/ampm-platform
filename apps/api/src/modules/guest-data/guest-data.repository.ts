import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { HOUSEMATE } from "../guests/after-erasure.js";
import { guestsNamed } from "../guests/guest-list.repository.js";

type Tx = Prisma.TransactionClient;

/** Somebody whom AMPM still holds, on the list or off it, with those of their household whom it holds too. */
const FOUND = {
  ...HOUSEMATE,
  project: { select: { id: true, name: true, dateTo: true } },
  household: {
    select: {
      id: true,
      name: true,
      deletedAt: true,
      guests: { where: { erasedAt: null }, select: HOUSEMATE },
    },
  },
} as const satisfies Prisma.GuestSelect;

/** Every word is in their name, their household's, one of their numbers, or their email address. */
const heldAs = (words: string): Prisma.GuestWhereInput[] =>
  words.split(/\s+/).map((word) => ({
    OR: [...guestsNamed(word), { email: { contains: word, mode: "insensitive" } }],
  }));

export type FoundRow = Prisma.GuestGetPayload<{ select: typeof FOUND }>;

/** Reads of guests for whoever asks what AMPM holds of them. Those who were erased are no longer found. */
@Injectable()
export class GuestDataRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The people whose name, household, number or address has every word of the search; those of the latest wedding first. */
  search(within: Prisma.GuestWhereInput, words: string, take: number): Promise<FoundRow[]> {
    return this.prisma.guest.findMany({
      where: { AND: [within, { erasedAt: null }, ...heldAs(words)] },
      orderBy: [
        { project: { dateTo: "desc" } },
        { firstName: "asc" },
        { lastName: { sort: "asc", nulls: "last" } },
        { id: "asc" },
      ],
      take,
      select: FOUND,
    });
  }

  find(
    within: Prisma.GuestWhereInput,
    { projectId, guestId: id }: { readonly projectId: string; readonly guestId: string },
    tx: Tx = this.prisma,
  ): Promise<FoundRow | null> {
    return tx.guest.findFirst({
      where: { AND: [within, { id, projectId, erasedAt: null }] },
      select: FOUND,
    });
  }
}
