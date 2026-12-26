import { randomUUID } from "node:crypto";

import type { Client } from "pg";
import { z } from "zod";

/*
 * Copies the seeded wedding, all it holds and its size turned up, so a load test runs over as many weddings as AMPM
 * expects to have at once. Every id in the copy is new; what points inside the wedding still points inside it.
 */

const rowSchema = z.record(z.string(), z.unknown());
type Row = z.infer<typeof rowSchema>;
type Rows = ReadonlyMap<string, readonly Row[]>;

/** The tables that hold a wedding's records, and the column that names whose they are. */
const BY_WEDDING = [
  "external_venues",
  "project_hotels",
  "functions",
  "payment_milestones",
  "documents",
  "vendor_assignments",
  "contracts",
  "approvals",
  "budget_lines",
  "invoices",
  "client_requests",
  "wedding_changes",
  "tasks",
  "cost_entries",
  "design_items",
  "invitations",
  "vendor_quotes",
  "vendor_proposals",
  "vendor_deliverables",
  "payments",
  "menus",
] as const;

/** Records that hang on one of those by the column named here, whatever kind of record it is. */
const BY_RECORD = [
  ["budget_line_versions", "budget_line_id"],
  ["approval_decisions", "approval_id"],
  ["design_versions", "design_item_id"],
  ["invitation_versions", "invitation_id"],
  ["menu_versions", "menu_id"],
  ["menu_items", "menu_version_id"],
  ["function_programme_items", "function_id"],
  ["task_steps", "task_id"],
  ["task_dependencies", "task_id"],
  ["comments", "entity_id"],
  ["media_assets", "owner_id"],
] as const;

/** How many more of each a full wedding has than the seeded one: about 60 lines, 90 tasks, 60 programme lines. */
const GROW = [
  ["budget_lines", 10],
  ["tasks", 10],
  ["function_programme_items", 3],
  ["cost_entries", 10],
] as const;

const idOf = (row: Row): string => z.string().parse(row["id"]);

async function rowsWhere(db: Client, table: string, column: string, ids: readonly string[]) {
  const found = await db.query(
    `select to_jsonb(t) as row from ${db.escapeIdentifier(table)} t where ${db.escapeIdentifier(column)} = any($1::uuid[])`,
    [ids],
  );
  return z
    .array(z.object({ row: rowSchema }))
    .parse(found.rows)
    .map(({ row }) => row);
}

/** A line or a task nothing else refers to can be there many times; one an approval or a contract names cannot. */
const canRepeat = (row: Row): boolean =>
  ["approval_id", "contract_id", "vendor_assignment_id", "change_id", "invoice_id"].every(
    (column) => (row[column] ?? null) === null,
  );

/** The wedding and all it holds, as it is copied: the parts that grow already turned up. */
export async function readWedding(db: Client, weddingId: string): Promise<Rows> {
  const rows = new Map<string, readonly Row[]>();
  rows.set("wedding_projects", await rowsWhere(db, "wedding_projects", "id", [weddingId]));
  for (const table of BY_WEDDING)
    rows.set(table, await rowsWhere(db, table, "project_id", [weddingId]));
  const ids = [...rows.values()].flat().map(idOf);
  for (const [table, column] of BY_RECORD) {
    const found = await rowsWhere(db, table, column, ids);
    rows.set(table, found);
    ids.push(...found.filter((row) => "id" in row).map(idOf));
  }
  for (const [table, times] of GROW) {
    const some = (rows.get(table) ?? []).filter(canRepeat);
    const more = Array.from({ length: times }, () =>
      some.map((row) => ({ ...row, id: randomUUID() })),
    );
    rows.set(table, [...(rows.get(table) ?? []), ...more.flat()]);
  }
  return rows;
}

/** What must differ from one wedding to the next, beside the ids. */
function asNumber(table: string, row: Row, number: number): Row {
  if (table === "wedding_projects")
    return { ...row, code: `LOAD-${number}`, name: `Load wedding ${number}` };
  if (table === "invoices") return { ...row, invoice_number: `LOAD/${number}/${idOf(row)}` };
  if (table === "payments") return { ...row, provider_ref: null };
  return row;
}

/** Writes one copy, with a new id for every old one. */
export async function writeCopy(db: Client, rows: Rows, number: number): Promise<void> {
  const ids = new Map<string, string>();
  for (const row of [...rows.values()].flat()) if ("id" in row) ids.set(idOf(row), randomUUID());
  const renew = (text: string): string =>
    text.replace(/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}/g, (id) => ids.get(id) ?? id);
  for (const [table, all] of rows) {
    const name = db.escapeIdentifier(table);
    await db.query(
      `insert into ${name} select * from jsonb_populate_recordset(null::${name}, $1::jsonb)`,
      [renew(JSON.stringify(all.map((row) => asNumber(table, row, number))))],
    );
  }
}
