import { Injectable } from "@nestjs/common";
import type { WeddingLostProperty } from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { Principal } from "../../policy/principal.types.js";
import { toDayFunction } from "../functions/day-function.view.js";
import { StandingFunctions } from "../functions/standing-functions.service.js";
import { RecordPictures } from "../media/record-pictures.service.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { LOST_ITEM_PHOTOS } from "./lost-property-keys.js";
import { LostPropertyRepository } from "./lost-property.repository.js";
import { toLostItem } from "./lost-property.view.js";

/** Everything that was found at a wedding (TW-45, D-425), with links to its photos that last 15 minutes. */
@Injectable()
export class LostPropertyBoard {
  constructor(
    private readonly records: WeddingRecords,
    private readonly functions: StandingFunctions,
    private readonly items: LostPropertyRepository,
    private readonly pictures: RecordPictures,
  ) {}

  async list(
    principal: Principal,
    access: Access,
    projectId: string,
  ): Promise<WeddingLostProperty> {
    await this.records.require(principal, access, projectId);
    return this.read(projectId);
  }

  /** The page after a change of it. */
  async read(projectId: string): Promise<WeddingLostProperty> {
    const [functions, rows] = await Promise.all([
      this.functions.list(projectId),
      this.items.list(projectId),
    ]);
    const ids = rows.map(({ id }) => id);
    const pictures = await this.pictures.list(LOST_ITEM_PHOTOS, ids);
    return {
      functions: functions.map(toDayFunction),
      items: rows.map((row) => toLostItem(row, pictures)),
    };
  }

  /** What keeps the wedding from closing (AC-15.2). */
  stillOpen(
    projectId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<readonly { readonly id: string; readonly name: string }[]> {
    return this.items.open(projectId, tx);
  }
}
