import { Injectable } from "@nestjs/common";
import { errors, isVendorGoingAhead, type WeddingProduction } from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { WeddingFunctionsRepository } from "../functions/wedding-functions.repository.js";
import { TeamReaders } from "../projects/team-readers.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ChecksRepository } from "../readiness/checks.repository.js";
import { VendorOptionsRepository } from "../vendors/options/vendor-options.repository.js";
import { ArtistFiles } from "./artist-files.service.js";
import { ArtistsRepository } from "./artists.repository.js";
import { ProductionItemsRepository } from "./production-items.repository.js";
import { ARTISTS, PRODUCTION } from "./production-keys.js";
import { toFunctionProduction } from "./production.view.js";

/**
 * Who performs at a wedding's functions and what each stage needs (TW-64, D-405), function by function in the order of
 * the wedding. What an act is paid is not among it: `ArtistFees` answers that to those who read AMPM's own costs.
 */
@Injectable()
export class Production {
  constructor(
    private readonly records: WeddingRecords,
    private readonly functions: WeddingFunctionsRepository,
    private readonly artists: ArtistsRepository,
    private readonly items: ProductionItemsRepository,
    private readonly files: ArtistFiles,
    private readonly checks: ChecksRepository,
    private readonly options: VendorOptionsRepository,
    private readonly readers: TeamReaders,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingProduction> {
    await this.records.require(principal, access, projectId);
    return this.read(principal, projectId);
  }

  /** The page after a change of one of them. */
  async read(principal: Principal, projectId: string): Promise<WeddingProduction> {
    const holder = toPolicyPrincipal(principal);
    const changes = [ARTISTS, PRODUCTION].some((key) =>
      can(holder, `${key}.update`, { projectId }),
    );
    const [rows, artists, items, checks, people, vendors] = await Promise.all([
      this.functions.list(projectId),
      this.artists.list(projectId),
      this.items.list(projectId),
      this.checks.byFunction(projectId),
      changes ? this.readers.on(projectId, `${PRODUCTION}.read`) : [],
      changes ? this.vendorsOf(projectId) : [],
    ]);
    const files = await this.files.of(artists.map(({ id }) => id));
    const standing = rows.filter(({ status }) => status !== "cancelled");
    return {
      functions: standing.map((row) =>
        toFunctionProduction(row, { artists, items, files, checks: checks.get(row.id) ?? [] }),
      ),
      people,
      vendors,
    };
  }

  /** A function of the wedding that goes ahead, for something new on it. */
  async requireFunction(
    projectId: string,
    functionId: string,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    const row = await this.functions.find(projectId, functionId, tx);
    if (!row) throw errors.notFound();
    if (row.status === "cancelled") throw errors.conflict("This function is cancelled");
  }

  /** Refuses, on its field, a vendor the family has not chosen. */
  async assertVendor(
    projectId: string,
    optionId: string | null | undefined,
    tx: Prisma.TransactionClient,
  ): Promise<void> {
    if (!optionId) return;
    const option = await this.options.find(projectId, optionId, tx);
    if (option && isVendorGoingAhead(option.status)) return;
    const message = "Choose a vendor the family has chosen";
    throw errors.validation([{ path: "vendorOptionId", message }]);
  }

  private async vendorsOf(projectId: string): Promise<WeddingProduction["vendors"]> {
    const options = await this.options.list(projectId);
    return options
      .filter(({ status }) => isVendorGoingAhead(status))
      .map(({ id, vendor, category }) => ({
        optionId: id,
        name: vendor.name,
        category: category.name,
      }));
  }
}
