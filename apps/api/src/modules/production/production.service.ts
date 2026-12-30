import { Injectable } from "@nestjs/common";
import type { WeddingProduction } from "@ampm/core";
import { can } from "@ampm/policy";

import type { Access } from "../../common/request-context.js";
import { toPolicyPrincipal, type Principal } from "../../policy/principal.types.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import { READ_TEAM, TeamReaders } from "../projects/team-readers.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ChecksRepository } from "../readiness/checks.repository.js";
import { CHECKS } from "../readiness/readiness-keys.js";
import { ChosenVendors } from "../vendors/options/chosen-vendors.service.js";
import { ArtistFiles } from "./artist-files.service.js";
import { ArtistsRepository } from "./artists.repository.js";
import { ProductionItemsRepository } from "./production-items.repository.js";
import { ARTISTS, PRODUCTION } from "./production-keys.js";
import { toFunctionProduction } from "./production.view.js";

const NO_CHECKS: Awaited<ReturnType<ChecksRepository["byFunction"]>> = new Map();

/**
 * Who performs at a wedding's functions and what each stage needs (TW-64, D-405), function by function in the order of
 * the wedding. What an act is paid is not among it: `ArtistFees` answers that to those who read AMPM's own costs.
 */
@Injectable()
export class Production {
  constructor(
    private readonly records: WeddingRecords,
    private readonly functions: StandingFunctions,
    private readonly artists: ArtistsRepository,
    private readonly items: ProductionItemsRepository,
    private readonly files: ArtistFiles,
    private readonly checks: ChecksRepository,
    private readonly vendors: ChosenVendors,
    private readonly readers: TeamReaders,
  ) {}

  async list(principal: Principal, access: Access, projectId: string): Promise<WeddingProduction> {
    await this.records.require(principal, access, projectId);
    return this.read(principal, projectId);
  }

  /**
   * The page after a change of one of them. The checks and the team are on it for whoever reads them on their own pages:
   * a Vendor Coordinator has every wedding's stage, and those only of the weddings they are on (D-448).
   */
  async read(principal: Principal, projectId: string): Promise<WeddingProduction> {
    const holder = toPolicyPrincipal(principal);
    const may = (key: string): boolean => can(holder, key, { projectId });
    const changes = [ARTISTS, PRODUCTION].some((key) => may(`${key}.update`));
    const [rows, artists, items, checks, people, vendors] = await Promise.all([
      this.functions.list(projectId),
      this.artists.list(projectId),
      this.items.list(projectId),
      may(`${CHECKS}.read`) ? this.checks.byFunction(projectId) : NO_CHECKS,
      changes && may(READ_TEAM) ? this.readers.on(projectId, `${PRODUCTION}.read`) : [],
      changes ? this.vendors.on(projectId) : [],
    ]);
    const files = await this.files.of(artists.map(({ id }) => id));
    return {
      functions: rows.map((row) =>
        toFunctionProduction(row, { artists, items, files, checks: checks.get(row.id) ?? [] }),
      ),
      people,
      vendors,
    };
  }
}
