import { Injectable } from "@nestjs/common";
import {
  vendorDayWarnings,
  type VendorAssignmentStatus,
  type VendorAvailabilityAnswer,
  type VendorOptionDays,
} from "@ampm/core";

import { VendorAvailabilityReads } from "../vendor-availability-reads.service.js";
import { VendorOptionsRepository, type VendorOptionRow } from "./vendor-options.repository.js";
import { daysOf } from "./vendor-options.view.js";

interface Days {
  readonly from: string;
  readonly to: string;
}

/** The team still counts on these: what stands in the way of the days is worth saying. */
const COUNTED_ON: readonly VendorAssignmentStatus[] = ["option", "shortlisted", "selected"];

const overlap = (a: Days, b: Days): boolean => a.from <= b.to && a.to >= b.from;

/**
 * Whether the vendors of a wedding are free on the days they are offered for (AC-08.3, D-330): what each said, and
 * whether another of AMPM's weddings goes ahead with it on one of them. It warns, and never stops anything.
 */
@Injectable()
export class VendorOptionDaysReads {
  constructor(
    private readonly options: VendorOptionsRepository,
    private readonly availability: VendorAvailabilityReads,
  ) {}

  /** By the option's id. All of them are one wedding's. */
  async of(rows: readonly VendorOptionRow[]): Promise<Map<string, VendorOptionDays>> {
    const [first] = rows;
    if (!first) return new Map();
    const vendorIds = rows.map(({ vendorId }) => vendorId);
    const [said, elsewhere] = await Promise.all([
      this.answers(rows),
      this.options.elsewhere(vendorIds, first.projectId),
    ]);
    return new Map(
      rows.map((row) => {
        const days = daysOf(row);
        const availability = said.get(keyOf(days))?.get(row.vendorId) ?? null;
        const isElsewhere = elsewhere.some(
          (other) => other.vendorId === row.vendorId && overlap(daysOf(other), days),
        );
        const isCounted = COUNTED_ON.includes(row.status);
        const warnings = isCounted ? vendorDayWarnings(availability, isElsewhere) : [];
        return [row.id, { ...days, availability, warnings }];
      }),
    );
  }

  /** One question for each run of days the options are for, and not one for each option. */
  private async answers(
    rows: readonly VendorOptionRow[],
  ): Promise<Map<string, Map<string, VendorAvailabilityAnswer>>> {
    const asked = new Map<string, { readonly days: Days; readonly vendorIds: Set<string> }>();
    for (const row of rows) {
      const days = daysOf(row);
      const group = asked.get(keyOf(days)) ?? { days, vendorIds: new Set<string>() };
      group.vendorIds.add(row.vendorId);
      asked.set(keyOf(days), group);
    }
    const answered = await Promise.all(
      [...asked].map(
        async ([key, { days, vendorIds }]) =>
          [key, await this.availability.over([...vendorIds], days)] as const,
      ),
    );
    return new Map(answered);
  }
}

const keyOf = ({ from, to }: Days): string => `${from}/${to}`;
