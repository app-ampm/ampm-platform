import { Injectable } from "@nestjs/common";
import type { ProviderKeySet } from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { Prisma } from "../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const ROW = {
  id: true,
  setKey: true,
  sealed: true,
  shownJson: true,
  updatedAt: true,
  editor: { select: { name: true } },
} as const satisfies Prisma.ProviderKeySetSelect;

export type ProviderKeyRow = Prisma.ProviderKeySetGetPayload<{ select: typeof ROW }>;

export interface SealedKeys {
  readonly sealed: string;
  readonly shown: Readonly<Record<string, string | null>>;
  readonly by: string;
}

/** Whether the database has no `provider_key_sets` yet, so that nobody can have pasted anything. */
export const isNoTableYet = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2021";

/** The keys pasted on the Developer page (D-436): `provider_key_sets`, sealed. */
@Injectable()
export class ProviderKeysRepository {
  constructor(private readonly prisma: PrismaService) {}

  all(): Promise<ProviderKeyRow[]> {
    return this.prisma.providerKeySet.findMany({ select: ROW, orderBy: { setKey: "asc" } });
  }

  save(set: ProviderKeySet, { sealed, shown, by }: SealedKeys, tx: Tx): Promise<ProviderKeyRow> {
    const data = { sealed, shownJson: shown, updatedBy: by };
    return tx.providerKeySet.upsert({
      where: { setKey: set },
      create: { setKey: set, ...data },
      update: data,
      select: ROW,
    });
  }

  /** Answers the row that went, or null when there was none. */
  async remove(set: ProviderKeySet, tx: Tx): Promise<{ readonly id: string } | null> {
    const row = await tx.providerKeySet.findUnique({
      where: { setKey: set },
      select: { id: true },
    });
    if (row) await tx.providerKeySet.deleteMany({ where: { id: row.id } });
    return row;
  }
}
