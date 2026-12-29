import { describe, expect, it } from "vitest";

import {
  addMonths,
  monthLabel,
  monthOf,
  monthsToKeep,
  partitionName,
  type PartitionedTable,
} from "./partition-months.js";

const AUDIT: PartitionedTable = { table: "audit_events" };
const NOTIFICATIONS: PartitionedTable = { table: "notifications" };

describe("partition months", () => {
  it("takes the month from UTC, whatever the local time zone says", () => {
    // 23:59 UTC on 31 January is already 1 February in India: still January's partition.
    expect(monthOf(new Date("2027-01-31T23:59:59.999Z"))).toEqual({ year: 2027, month: 1 });
    expect(monthOf(new Date("2027-01-31T20:00:00.000-05:00"))).toEqual({ year: 2027, month: 2 });
    expect(monthOf(new Date("2027-02-01T00:00:00.000Z"))).toEqual({ year: 2027, month: 2 });
    expect(monthOf(new Date("2027-02-01T05:29:59.000+05:30"))).toEqual({ year: 2027, month: 1 });
  });

  it("adds months across year ends, forwards and backwards", () => {
    expect(addMonths({ year: 2027, month: 12 }, 1)).toEqual({ year: 2028, month: 1 });
    expect(addMonths({ year: 2027, month: 11 }, 14)).toEqual({ year: 2029, month: 1 });
    expect(addMonths({ year: 2027, month: 1 }, -1)).toEqual({ year: 2026, month: 12 });
    expect(addMonths({ year: 2027, month: 6 }, 0)).toEqual({ year: 2027, month: 6 });
    expect(addMonths({ year: 2027, month: 1 }, 12)).toEqual({ year: 2028, month: 1 });
  });

  it("keeps the current month and the months ahead, oldest first", () => {
    expect(monthsToKeep(new Date("2027-11-15T10:00:00Z"), 3).map(monthLabel)).toEqual([
      "2027-11",
      "2027-12",
      "2028-01",
      "2028-02",
    ]);
    expect(monthsToKeep(new Date("2026-11-20T00:00:00Z"), 0).map(monthLabel)).toEqual(["2026-11"]);
  });

  it("names a partition as the migrations do", () => {
    expect(partitionName(AUDIT, { year: 2027, month: 2 })).toBe("audit_events_2027_02");
    expect(partitionName(NOTIFICATIONS, { year: 2027, month: 11 })).toBe("notifications_2027_11");
  });
});
