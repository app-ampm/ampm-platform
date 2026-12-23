import { Injectable } from "@nestjs/common";
import {
  errors,
  indiaDate,
  isVendorWordStale,
  vendorOverDays,
  type VendorAvailabilityAnswer,
  type VendorAvailabilityList,
  type VendorAvailabilityWindow,
  type VendorDays,
} from "@ampm/core";

import { isoDay } from "../../db/stored-times.js";
import { ConfigService } from "../admin/config/config.service.js";
import {
  VendorAvailabilityRepository,
  type VendorDaysRow,
  type VendorWindowRow,
} from "./vendor-availability.repository.js";
import { VendorsRepository } from "./vendors.repository.js";

const daysOf = ({ dateFrom, dateTo, status, verifiedAt }: Omit<VendorDaysRow, "vendorId">) => ({
  dateFrom: isoDay(dateFrom),
  dateTo: isoDay(dateTo),
  status,
  verifiedAt: verifiedAt.toISOString(),
});

/**
 * When vendors are free, as AMPM last heard it (GP-21, D-328). AMPM counts on a vendor's word for as many days as
 * `vendors.availability` says; what is older is still shown, and marked to be asked again.
 */
@Injectable()
export class VendorAvailabilityReads {
  constructor(
    private readonly vendors: VendorsRepository,
    private readonly windows: VendorAvailabilityRepository,
    private readonly config: ConfigService,
  ) {}

  /** What was written down for a vendor and is not over by India's day. */
  async list(vendorId: string): Promise<VendorAvailabilityList> {
    if (!(await this.vendors.exists(vendorId))) throw errors.notFound();
    const rows = await this.windows.listFrom(vendorId, indiaDate(new Date()));
    return { items: await Promise.all(rows.map((row) => this.toView(row))) };
  }

  async toView(row: VendorWindowRow): Promise<VendorAvailabilityWindow> {
    const days = daysOf(row);
    const { id, source, note, verifier } = row;
    return {
      id,
      ...days,
      source,
      note,
      verifiedBy: verifier,
      isStale: await this.isStale(days.verifiedAt),
    };
  }

  /** What each vendor said of the range, by its id; one somebody has still to ask is not there. */
  async over(
    vendorIds: readonly string[],
    { from, to }: { readonly from: string; readonly to: string },
  ): Promise<Map<string, VendorAvailabilityAnswer>> {
    const said = new Map<string, VendorDays[]>();
    for (const row of await this.windows.over(vendorIds, from, to)) {
      said.set(row.vendorId, [...(said.get(row.vendorId) ?? []), daysOf(row)]);
    }
    const answers = new Map<string, VendorAvailabilityAnswer>();
    for (const [vendorId, days] of said) {
      const answer = vendorOverDays(days, from, to);
      if (!answer) continue;
      answers.set(vendorId, { ...answer, isStale: await this.isStale(answer.verifiedAt) });
    }
    return answers;
  }

  private async isStale(verifiedAt: string): Promise<boolean> {
    const { maxAgeDays } = await this.config.get("vendors.availability");
    return isVendorWordStale(verifiedAt, maxAgeDays, new Date());
  }
}
