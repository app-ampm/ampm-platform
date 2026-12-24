import { Injectable, type OnModuleInit } from "@nestjs/common";

import type { Prisma } from "../../generated/prisma/client.js";
import { VendorContracts } from "../budget/contracts/vendor-contracts.service.js";
import {
  WeddingVendors,
  type KeepsWeddingVendors,
  type VendorAt,
  type VendorOnWedding,
} from "../budget/contracts/wedding-vendors.js";
import { OptionWrites } from "../vendors/options/option-writes.service.js";
import {
  VendorOptionEndings,
  type EndsWithOption,
} from "../vendors/options/vendor-option-endings.js";
import { VendorOptionNotices } from "../vendors/options/vendor-option-notices.js";
import { VendorOptionsRepository } from "../vendors/options/vendor-options.repository.js";
import { VendorStanding } from "./vendor-standing.service.js";

type Tx = Prisma.TransactionClient;

/**
 * What joins a wedding's vendors to the contracts and invoices AMPM has with them (D-335). To the budget it is
 * whoever keeps the vendors; to the vendors it is what ends with one: a contract nobody signed, while a signed one
 * keeps its vendor on the wedding until a person ends it.
 */
@Injectable()
export class VendorPapersLink implements KeepsWeddingVendors, EndsWithOption, OnModuleInit {
  constructor(
    private readonly vendors: WeddingVendors,
    private readonly endings: VendorOptionEndings,
    private readonly options: VendorOptionsRepository,
    private readonly writes: OptionWrites,
    private readonly standing: VendorStanding,
    private readonly contracts: VendorContracts,
    private readonly notices: VendorOptionNotices,
  ) {}

  onModuleInit(): void {
    this.vendors.keptBy(this);
    this.endings.register(this);
  }

  async hold({ projectId, optionId }: VendorAt, tx: Tx): Promise<VendorOnWedding | null> {
    await this.options.lock([optionId], tx);
    const option = await this.options.find(projectId, optionId, tx);
    return option && { name: option.vendor.name, status: option.status };
  }

  async contractMoved(at: VendorAt, actorId: string, tx: Tx): Promise<void> {
    await this.standing.follow(await this.writes.hold(at, tx), actorId);
  }

  tellSigned(projectId: string, actorId: string): Promise<void> {
    return this.notices.contractSigned(projectId, actorId);
  }

  async optionEnded(optionId: string, actorId: string, tx: Tx): Promise<void> {
    await this.contracts.endWith(optionId, actorId, tx);
  }
}
