import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { SheetAt } from "./cues.repository.js";

type Tx = Prisma.TransactionClient;

const SHEET = {
  id: true,
  functionId: true,
  version: true,
  cues: true,
  sentAt: true,
  sender: { select: { name: true } },
} as const satisfies Prisma.RunOfShowVersionSelect;

export type SheetRow = Prisma.RunOfShowVersionGetPayload<{ select: typeof SHEET }>;

/** Queries on `run_of_show_versions`: what the crew was sent. A version is written once and never changed. */
@Injectable()
export class SheetsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The last version of each function of the wedding. */
  async latest(projectId: string): Promise<ReadonlyMap<string, SheetRow>> {
    const rows = await this.prisma.runOfShowVersion.findMany({
      where: { projectId },
      distinct: ["functionId"],
      orderBy: [{ functionId: "asc" }, { version: "desc" }],
      select: SHEET,
    });
    return new Map(rows.map((row) => [row.functionId, row]));
  }

  async last(functionId: string, tx: Tx): Promise<SheetRow | null> {
    return tx.runOfShowVersion.findFirst({
      where: { functionId },
      orderBy: { version: "desc" },
      select: SHEET,
    });
  }

  async add(
    at: SheetAt,
    sheet: { readonly version: number; readonly cues: Prisma.InputJsonValue },
    sentBy: string,
    tx: Tx,
  ): Promise<string> {
    const data = { ...at, ...sheet, sentBy };
    return (await tx.runOfShowVersion.create({ data, select: { id: true } })).id;
  }
}
