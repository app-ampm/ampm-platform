import { Injectable } from "@nestjs/common";
import { errors } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import type { OptionAt } from "../vendors/options/vendor-options-reads.service.js";
import {
  VendorOptionsRepository,
  type VendorOptionRow,
} from "../vendors/options/vendor-options.repository.js";

/** A vendor of a wedding, both held still by the transaction that changes what hangs on it. */
export interface HeldOption {
  readonly projectId: string;
  readonly option: VendorOptionRow;
  readonly tx: Prisma.TransactionClient;
}

/**
 * What every change of a quote or a proposal goes through: the wedding is open and in reach, and it and the vendor
 * are held until the change is saved, in that order, as everything of a wedding's vendors is.
 */
@Injectable()
export class OptionWrites {
  constructor(
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly options: VendorOptionsRepository,
  ) {}

  async on<T>(
    principal: Principal,
    access: Access,
    at: OptionAt,
    change: (held: HeldOption) => Promise<T>,
  ): Promise<T> {
    await this.records.requireOpen(principal, access, at.projectId);
    return this.prisma.$transaction(async (tx) => change(await this.hold(at, tx)));
  }

  /** The same inside a transaction of somebody else's, such as the one that keeps a file. */
  async hold({ projectId, optionId }: OptionAt, tx: Prisma.TransactionClient): Promise<HeldOption> {
    await this.records.hold(projectId, tx);
    await this.options.lock([optionId], tx);
    const option = await this.options.find(projectId, optionId, tx);
    if (!option) throw errors.notFound();
    return { projectId, option, tx };
  }
}

/** Refuses anything new for a vendor the wedding has let go. */
export function assertOnWedding({ status, vendor }: VendorOptionRow): void {
  if (status !== "cancelled" && status !== "declined") return;
  throw errors.conflict(`${vendor.name} is off the wedding`);
}
