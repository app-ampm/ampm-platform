import { Prisma } from "../src/generated/prisma/client.js";
import type { PrismaService } from "../src/db/prisma.service.js";

/** One cell of the database that was given a value nothing else has. */
export interface PlantedCell {
  /** "guests.phone" */
  readonly column: string;
  readonly rowId: string;
}

export interface PlantedCells {
  readonly cells: readonly PlantedCell[];
  /** Those whose values an answer has in it, whatever it calls them and however deep. */
  seenIn(answer: unknown): PlantedCell[];
}

interface Column {
  readonly table: string;
  readonly column: string;
  readonly type: string;
}

interface Reference {
  readonly child: string;
  readonly column: string;
  readonly parent: string;
}

/** Rows by their tables. */
type Rows = ReadonlyMap<string, readonly string[]>;

const name = (identifier: string) => Prisma.raw(`"${identifier}"`);
const AMOUNT = /(amount|price|rate|cost)/;
/** Another of these only stops a link, a session or a file from opening, and none of them is a word. */
const OPENS = /(_hash|_key|_ref|checksum)$/;

/** The columns of words and of money. */
const columnsOf = (prisma: PrismaService) => prisma.$queryRaw<Column[]>`
  SELECT table_name AS "table", column_name AS "column", data_type AS "type"
  FROM information_schema.columns
  WHERE table_schema = 'public' AND data_type IN ('text', 'character varying', 'numeric')
  ORDER BY 1, 2`;

const referencesOf = (prisma: PrismaService) => prisma.$queryRaw<Reference[]>`
  SELECT c.conrelid::regclass::text AS child, a.attname::text AS "column", c.confrelid::regclass::text AS parent
  FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
  WHERE c.contype = 'f' AND array_length(c.conkey, 1) = 1`;

/** The rows that say they are of this wedding, then whatever hangs on them. */
async function rowsOf(prisma: PrismaService, projectId: string): Promise<Rows> {
  const ids = async (table: string, column: string, of: readonly string[]) =>
    (
      await prisma.$queryRaw<{ id: string }[]>`
        SELECT id::text AS id FROM ${name(table)} WHERE ${name(column)}::text = ANY(${of})`
    ).map(({ id }) => id);
  const having = async (column: string) =>
    (
      await prisma.$queryRaw<{ table: string }[]>`
        SELECT table_name AS "table" FROM information_schema.columns
        WHERE table_schema = 'public' AND column_name = ${column}`
    ).map(({ table }) => table);
  const withId = new Set(await having("id"));
  const rows = new Map<string, string[]>([["wedding_projects", [projectId]]]);
  for (const table of await having("project_id"))
    if (withId.has(table)) rows.set(table, await ids(table, "project_id", [projectId]));
  const references = await referencesOf(prisma);
  for (let isMore = true; isMore;) {
    isMore = false;
    for (const { child, column, parent } of references) {
      const parents = rows.get(parent) ?? [];
      if (rows.has(child) || !withId.has(child) || parents.length === 0) continue;
      rows.set(child, await ids(child, column, parents));
      isMore = true;
    }
  }
  return rows;
}

/** What a cell may take, the first that it does: words, a number to ring, an address, or money. */
const valuesOf = ({ column, type }: Column, count: number): readonly (string | number)[] => {
  if (type === "numeric") return AMOUNT.test(column) ? [7_000_000 + count] : [];
  if (/phone|whatsapp_number/.test(column)) return [`+9190000${String(count).padStart(5, "0")}`];
  if (column === "email") return [`planted-${count}@example.com`];
  // Four characters, and the second time capitals: a document's last four takes nothing else.
  const mark = count.toString(36).padStart(3, "0");
  return [`~${mark}`, `Z${mark.toUpperCase()}`];
};

async function put(prisma: PrismaService, { table, column }: Column, id: string, value: unknown) {
  try {
    await prisma.$executeRaw`UPDATE ${name(table)} SET ${name(column)} = ${value} WHERE id::text = ${id}`;
    return true;
  } catch {
    // What the database holds to a rule, or never lets anybody change, stays as it is.
    return false;
  }
}

/** Every word and every number an answer has in it. */
function* leavesOf(answer: unknown): Generator<string | number> {
  if (typeof answer === "string" || typeof answer === "number") yield answer;
  else if (typeof answer === "object" && answer !== null)
    for (const part of Object.values(answer)) yield* leavesOf(part);
}

/**
 * Gives every cell of words and of money of one wedding a value of its own, by which an answer that has it in it shows
 * where it is from. A column that is added later is planted by itself.
 *
 * @example
 * const planted = await plantCells(prisma, projectId);
 * planted.seenIn(res.body); // [{ column: "guests.first_name", rowId: "0192…" }]
 */
export async function plantCells(prisma: PrismaService, projectId: string): Promise<PlantedCells> {
  const rows = await rowsOf(prisma, projectId);
  const cells: (PlantedCell & { readonly value: string | number })[] = [];
  for (const column of await columnsOf(prisma)) {
    if (OPENS.test(column.column)) continue;
    for (const rowId of rows.get(column.table) ?? []) {
      for (const value of valuesOf(column, cells.length + 1)) {
        if (!(await put(prisma, column, rowId, value))) continue;
        cells.push({ column: `${column.table}.${column.column}`, rowId, value });
        break;
      }
    }
  }
  return {
    cells,
    seenIn: (answer) => {
      const said = [...leavesOf(answer)];
      const words = said.filter((one) => typeof one === "string").join("\n");
      const numbers = new Set(said.filter((one) => typeof one === "number"));
      return cells.filter(({ value }) =>
        typeof value === "string"
          ? words.includes(value)
          : numbers.has(value) || numbers.has(value * 100) || words.includes(String(value)),
      );
    },
  };
}
