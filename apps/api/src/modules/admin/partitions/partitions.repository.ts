import { Injectable } from "@nestjs/common";

import { PrismaService } from "../../../db/prisma.service.js";
import { monthLabel, type PartitionedTable, type PartitionMonth } from "./partition-months.js";

/** What the system catalog says about a partitioned table. */
export interface PartitionCatalog {
  /** The names of its attached partitions, the DEFAULT one included. */
  readonly partitions: ReadonlySet<string>;
  /** Its DEFAULT partition, or null when it has none. */
  readonly defaultPartition: string | null;
}

/** One month's result: created now, found attached, or refused because DEFAULT already holds its rows. */
export type MonthOutcome =
  | { readonly kind: "created" }
  | { readonly kind: "exists" }
  | { readonly kind: "blocked"; readonly defaultPartition: string; readonly rows: number };

/** What `add_month_partition` answers with. */
interface MonthRow {
  readonly outcome: MonthOutcome["kind"];
  readonly defaultPartition: string | null;
  readonly held: number | null;
}

/**
 * The partition queries of the maintenance job: the catalog read, and the create, which is the database's own function
 * because only the owner of a table may partition it. Queries only; which months to keep is the service's rule.
 */
@Injectable()
export class PartitionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** The table's attached partitions and its DEFAULT partition, from the system catalog (no table lock). */
  async catalog(spec: PartitionedTable): Promise<PartitionCatalog> {
    const rows = await this.prisma.$queryRaw<{ name: string; isDefault: boolean }[]>`
      SELECT c.relname::text AS name, c.oid = pt.partdefid AS "isDefault"
      FROM pg_partitioned_table pt
      JOIN pg_inherits i ON i.inhparent = pt.partrelid
      JOIN pg_class c ON c.oid = i.inhrelid
      WHERE pt.partrelid = to_regclass(${spec.table})`;
    return {
      partitions: new Set(rows.map((row) => row.name)),
      defaultPartition: rows.find((row) => row.isDefault)?.name ?? null,
    };
  }

  /**
   * Creates one month's partition unless it is already attached, in one short transaction that locks the parent first, so a
   * concurrent run finds the partition in place. When DEFAULT already holds rows of the month it creates nothing and says
   * so: those rows must be moved by hand (data-model.md §3).
   */
  async createMonth({ table }: PartitionedTable, month: PartitionMonth): Promise<MonthOutcome> {
    const [row] = await this.prisma.$queryRaw<MonthRow[]>`
      SELECT outcome, default_partition AS "defaultPartition", held
      FROM add_month_partition(${table}, ${`${monthLabel(month)}-01`}::date)`;
    if (!row) throw new Error(`No answer about ${table} ${monthLabel(month)}`);
    const { outcome: kind, defaultPartition, held } = row;
    if (kind !== "blocked") return { kind };
    return { kind, defaultPartition: defaultPartition ?? "", rows: held ?? 0 };
  }
}
