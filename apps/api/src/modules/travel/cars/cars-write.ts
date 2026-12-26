import { Injectable } from "@nestjs/common";
import type { WeddingCars } from "@ampm/core";

import type { Access } from "../../../common/request-context.js";
import { PrismaService } from "../../../db/prisma.service.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { staffId, type Principal } from "../../../policy/principal.types.js";
import { WeddingRecords } from "../../projects/wedding-records.service.js";
import { WeddingCarsService } from "./wedding-cars.service.js";

/** A change of the cars, with everything it needs to be written: who makes it, and in which transaction. */
export interface CarsChange {
  readonly projectId: string;
  readonly actorId: string;
  readonly tx: Prisma.TransactionClient;
}

/**
 * Runs a change of a wedding's cars or their rides while it holds the wedding, so that no car is out twice and nobody
 * sits in two, and answers with all of them: a ride that takes people from another changes both.
 */
@Injectable()
export class CarsWrite {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly cars: WeddingCarsService,
  ) {}

  async run(
    principal: Principal,
    access: Access,
    projectId: string,
    change: (write: CarsChange) => Promise<void>,
  ): Promise<WeddingCars> {
    await this.records.requireOpen(principal, access, projectId);
    const actorId = staffId(principal);
    await this.prisma.$transaction(async (tx) => {
      await this.records.hold(projectId, tx);
      await change({ projectId, actorId, tx });
    });
    return this.cars.all(principal, projectId);
  }
}
