import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaDay,
  type FunctionGivenNumbers,
  type GivenNumbersFile,
  type GiveNumbersRequest,
  type WeddingGivenNumbers,
} from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { workbookOf } from "../../../common/workbook/workbook.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { AuditService } from "../../../policy/audit.service.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { WeddingFunctionsRepository } from "../../functions/wedding-functions.repository.js";
import { GuestStandings } from "../../guests/guest-standings.service.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { givenFor, givenNumbersSheet } from "./given-numbers-sheet.js";
import { GivenNumbersRepository } from "./given-numbers.repository.js";
import { byFunction, toStored } from "./given-numbers.view.js";

type Tx = Prisma.TransactionClient;

const ENTITY = "menu_headcount";

/**
 * The numbers AMPM gives the hotel or the caterer for each function (AC-09.6, AC-11.1, D-381). Numbers stay as they
 * were given, whatever the guests answer later: what has changed since is worked out beside them, and the team gives
 * new ones.
 */
@Injectable()
export class GivenNumbersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly functions: WeddingFunctionsRepository,
    private readonly standings: GuestStandings,
    private readonly given: GivenNumbersRepository,
    private readonly audit: AuditService,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingGivenNumbers> {
    await this.records.require(principal, access, projectId);
    return { functions: await this.read(projectId) };
  }

  async give(
    principal: Principal,
    access: Access,
    projectId: string,
    { functionId, givenTo, after, ...numbers }: GiveNumbersRequest,
  ): Promise<WeddingGivenNumbers> {
    await this.records.requireOpen(principal, access, projectId);
    const givenBy = staffId(principal);
    const plates = toStored(numbers);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      const last = await this.given.last(projectId, functionId, tx);
      if ((last?.id ?? null) !== after) {
        throw errors.conflict("Newer numbers were given for this function. Look at those first.");
      }
      const isAnybody = plates.guaranteedCount > 0;
      await this.assertGivable({ projectId, functionId, isAnybody, isFirst: last === null }, tx);
      const told = { givenTo, givenAt: new Date(), givenBy };
      const id = await this.given.create({ projectId, functionId, ...plates, ...told }, tx);
      const said = { functionId, givenTo, ...plates };
      const event = { action: "create", entityType: ENTITY, entityId: id } as const;
      await this.audit.record({ ...event, projectId, after: said }, tx);
    });
    return { functions: await this.read(projectId) };
  }

  /** What was given last for every function, as an Excel file for the hotel. Each file taken is written down (§9). */
  async file(principal: Principal, access: Access, projectId: string): Promise<GivenNumbersFile> {
    const { name, code } = await this.records.require(principal, access, projectId);
    const rows = givenFor(await this.read(projectId));
    if (rows.length === 0) throw errors.conflict("No numbers were given yet.");
    const bytes = await workbookOf([givenNumbersSheet(name, rows)]);
    const rowCount = rows.length;
    const event = { action: "export", entityType: "wedding_project", entityId: projectId } as const;
    await this.audit.record({ ...event, projectId, after: { file: "given_numbers", rowCount } });
    return {
      fileName: `${code.toLowerCase()}-numbers-${indiaDay(new Date())}.xlsx`,
      workbook: bytes.toString("base64"),
      rowCount,
    };
  }

  private async read(projectId: string): Promise<FunctionGivenNumbers[]> {
    const [headcounts, rows] = await Promise.all([
      this.standings.onWedding(projectId),
      this.given.list(projectId),
    ]);
    return byFunction(headcounts, rows);
  }

  /** Numbers are for a function that goes ahead. One that is off takes zero alone, from whoever had been given some. */
  private async assertGivable(
    of: {
      readonly projectId: string;
      readonly functionId: string;
      readonly isAnybody: boolean;
      readonly isFirst: boolean;
    },
    tx: Tx,
  ): Promise<void> {
    const row = await this.functions.find(of.projectId, of.functionId, tx);
    if (row && row.status !== "cancelled") return;
    if (of.isFirst) {
      const message = "Choose one of this wedding’s functions";
      throw errors.validation([{ path: "functionId", message }]);
    }
    if (of.isAnybody) throw errors.conflict("This function is called off. Give zero for it.");
  }
}
