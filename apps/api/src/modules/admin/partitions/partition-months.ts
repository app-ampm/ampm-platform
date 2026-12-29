/**
 * Month arithmetic for the monthly partitions of the two log tables (data.md: `audit_events` and `notifications` are
 * range-partitioned by month, migration 20261028050928_partition_audit_notifications). Pure, with no I/O. The database
 * makes the partitions itself (`add_month_partition`, migration 20270312000000_app_database_role).
 */

/** A range-partitioned log table. */
export interface PartitionedTable {
  readonly table: "audit_events" | "notifications";
}

/** The monthly-partitioned tables (data.md), in the order the maintenance job keeps them. */
export const PARTITIONED_TABLES: readonly PartitionedTable[] = [
  { table: "audit_events" },
  { table: "notifications" },
];

/** A calendar month. Partitions run from midnight UTC on its first day to midnight UTC on the next month's. */
export interface PartitionMonth {
  readonly year: number;
  /** 1 (January) to 12 (December). */
  readonly month: number;
}

/** The UTC month an instant falls in: the bounds are UTC whatever the server's or the database's time zone. */
export function monthOf(instant: Date): PartitionMonth {
  return { year: instant.getUTCFullYear(), month: instant.getUTCMonth() + 1 };
}

/** The month `count` months after `start`, or before it when `count` is negative. */
export function addMonths(start: PartitionMonth, count: number): PartitionMonth {
  const index = start.year * 12 + (start.month - 1) + count;
  const year = Math.floor(index / 12);
  return { year, month: index - year * 12 + 1 };
}

/**
 * The months that must have a partition at `now`: its own month and the `ahead` months after it, oldest first.
 *
 * @example
 * monthsToKeep(new Date("2027-11-15T00:00:00Z"), 2); // 2027-11, 2027-12, 2028-01
 */
export function monthsToKeep(now: Date, ahead: number): PartitionMonth[] {
  const current = monthOf(now);
  return Array.from({ length: ahead + 1 }, (_, offset) => addMonths(current, offset));
}

/** `2027-02`: a month as the job's records and logs show it. */
export function monthLabel(month: PartitionMonth): string {
  return `${month.year}-${String(month.month).padStart(2, "0")}`;
}

/** `audit_events_2027_02`: the partition naming of the migrations. */
export function partitionName(spec: PartitionedTable, month: PartitionMonth): string {
  return `${spec.table}_${month.year}_${String(month.month).padStart(2, "0")}`;
}
