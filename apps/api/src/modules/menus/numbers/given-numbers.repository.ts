import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";

type Tx = Prisma.TransactionClient;

const GIVEN = {
  id: true,
  guaranteedCount: true,
  veg: true,
  nonVeg: true,
  jain: true,
  vegan: true,
  eggetarian: true,
  otherFood: true,
  foodUnknown: true,
  children: true,
  infants: true,
  givenTo: true,
  givenAt: true,
  giver: { select: { id: true, name: true } },
} as const satisfies Prisma.MenuHeadcountSelect;

const FOR_FUNCTION = {
  ...GIVEN,
  weddingFunction: {
    select: {
      id: true,
      name: true,
      functionDate: true,
      startTime: true,
      functionType: { select: { typeKey: true } },
    },
  },
} as const satisfies Prisma.MenuHeadcountSelect;

export type GivenRow = Prisma.MenuHeadcountGetPayload<{ select: typeof GIVEN }>;
/** Numbers with the function they are for, whether it still goes ahead or not. */
export type GivenForFunctionRow = Prisma.MenuHeadcountGetPayload<{ select: typeof FOR_FUNCTION }>;

/** What a kitchen cooks for, as it is stored: a number for each kind of food. */
export type StoredPlates = Omit<GivenRow, "id" | "givenTo" | "givenAt" | "giver">;

export interface NewNumbers extends StoredPlates {
  readonly projectId: string;
  readonly functionId: string;
  readonly givenTo: string;
  readonly givenAt: Date;
  readonly givenBy: string;
}

/** Queries on `menu_headcounts`. The caller has shown that it reaches the wedding. */
@Injectable()
export class GivenNumbersRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Everything a wedding's hotel or caterer was told, the last first. */
  list(projectId: string): Promise<GivenForFunctionRow[]> {
    return this.prisma.menuHeadcount.findMany({
      where: { projectId, deletedAt: null },
      orderBy: [{ givenAt: "desc" }, { id: "desc" }],
      select: FOR_FUNCTION,
    });
  }

  /** The numbers given last for a function. */
  async last(projectId: string, functionId: string, tx: Tx): Promise<{ id: string } | null> {
    return tx.menuHeadcount.findFirst({
      where: { projectId, functionId, deletedAt: null },
      orderBy: [{ givenAt: "desc" }, { id: "desc" }],
      select: { id: true },
    });
  }

  async create(numbers: NewNumbers, tx: Tx): Promise<string> {
    const data = { ...numbers, createdBy: numbers.givenBy };
    const { id } = await tx.menuHeadcount.create({ data, select: { id: true } });
    return id;
  }
}
