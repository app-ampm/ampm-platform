import { Injectable } from "@nestjs/common";
import { indiaDate, unconfirmedWorks, type UnconfirmedWork } from "@ampm/core";

import { isoDay } from "../../../db/stored-times.js";
import { listReach } from "../../../policy/list-reach.js";
import type { Principal } from "../../../policy/principal.types.js";
import { ConfigService } from "../../admin/config/config.service.js";
import { VENDOR_ASSIGNMENTS } from "../vendor-audience.js";
import {
  UnconfirmedVendorsRepository,
  type StandingVendorRow,
} from "./unconfirmed-vendors.repository.js";

/** A wedding asked about, and the day it begins. */
export interface WeddingAt {
  readonly id: string;
  readonly dateFrom: Date;
}

/** The day the work is for: its function's, once it has one, or the wedding's first. */
const dayOf = ({ weddingFunction }: StandingVendorRow, { dateFrom }: WeddingAt): Date =>
  weddingFunction?.functionDate ?? dateFrom;

/**
 * The work of some weddings that nobody has signed for though its day is near (AC-29.4, D-340), for who reads their
 * vendors: from as many days before as `vendors.confirmation` says, until the day itself. A wedding with none is not
 * in the answer.
 */
@Injectable()
export class UnconfirmedVendors {
  constructor(
    private readonly vendors: UnconfirmedVendorsRepository,
    private readonly config: ConfigService,
  ) {}

  async on(
    principal: Principal,
    weddings: readonly WeddingAt[],
    now: Date,
  ): Promise<ReadonlyMap<string, UnconfirmedWork[]>> {
    const scope = listReach(principal, `${VENDOR_ASSIGNMENTS}.read`);
    if (scope === null || weddings.length === 0) return new Map();
    const { daysBefore } = await this.config.get("vendors.confirmation");
    const [today, until] = [indiaDate(now), indiaDate(now, daysBefore)];
    const ids = weddings.map(({ id }) => id);
    const rows = await this.vendors.standing(principal, scope, ids);
    const late = weddings.map((wedding) => {
      const near = rows.filter((row) => {
        const day = dayOf(row, wedding);
        return row.projectId === wedding.id && day >= today && day <= until;
      });
      return [wedding.id, worksOf(near, wedding)] as const;
    });
    return new Map(late.filter(([, works]) => works.length > 0));
  }
}

/** The soonest first; what is for the same day stays in the order of the kinds of work. */
function worksOf(rows: readonly StandingVendorRow[], wedding: WeddingAt): UnconfirmedWork[] {
  const options = rows.map((row) => ({ ...row, function: row.weddingFunction }));
  return unconfirmedWorks(options)
    .map(({ option, isChosen }) => ({
      category: option.category.name,
      function: option.function?.name ?? null,
      vendor: isChosen ? { optionId: option.id, name: option.vendor.name } : null,
      day: isoDay(dayOf(option, wedding)),
    }))
    .sort((a, b) => a.day.localeCompare(b.day));
}
