import { ExpansionBudget, readEntry } from "../../../modules/documents/content/zip-inflate.js";
import { readZip } from "../../../modules/documents/content/zip.js";

/*
 * Reads a workbook back as a spreadsheet does, for the specs of the writer and of what is written with it. It goes
 * through AMPM's own reader of Office files, which knows nothing of the writer. Test-only.
 */

/** A sheet as a table: every row by the names of its columns, a day as "2027-04-21" and an amount as it is stored. */
export interface ReadSheet {
  readonly name: string;
  readonly columns: readonly string[];
  readonly rows: readonly Readonly<Record<string, string>>[];
}

const DAY_LOOK = "2";
const DAY_ZERO = Date.UTC(1899, 11, 30);

const plain = (xml: string): string =>
  xml
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");

const dayOf = (number: string): string =>
  new Date(DAY_ZERO + Number(number) * 86_400_000).toISOString().slice(0, 10);

/** The parts of a workbook by their names. */
export async function partsOf(bytes: Buffer): Promise<ReadonlyMap<string, string>> {
  const budget = new ExpansionBudget();
  const parts = new Map<string, string>();
  for (const entry of readZip(bytes)) {
    const part = await readEntry(bytes, entry, budget, "file_damaged");
    parts.set(entry.name, part.toString("utf8"));
  }
  return parts;
}

function rowsOf(xml: string, texts: readonly string[]): ReadonlyMap<string, string>[] {
  return [...xml.matchAll(/<row r="\d+">(.*?)<\/row>/gs)].map(([, row = ""]) => {
    const cells = row.matchAll(/<c r="([A-Z]+)\d+"(?: s="(\d)")?(?: t="(s)")?><v>(.*?)<\/v><\/c>/g);
    return new Map(
      [...cells].map(([, column = "", look, type, value = ""]) => {
        if (type === "s") return [column, texts[Number(value)] ?? ""];
        return [column, look === DAY_LOOK ? dayOf(value) : value];
      }),
    );
  });
}

/**
 * The sheets of a workbook, in the order of their tabs.
 *
 * @example
 * const [totals, invoices] = await readWorkbook(Buffer.from(file.workbook, "base64"));
 */
export async function readWorkbook(bytes: Buffer): Promise<ReadSheet[]> {
  const parts = await partsOf(bytes);
  const strings = parts.get("xl/sharedStrings.xml") ?? "";
  const texts = [...strings.matchAll(/<si><t[^>]*>(.*?)<\/t><\/si>/gs)].map(([, text = ""]) =>
    plain(text),
  );
  const named = [...(parts.get("xl/workbook.xml") ?? "").matchAll(/<sheet name="([^"]*)"/g)];
  return named.map(([, name = ""], index) => {
    const xml = parts.get(`xl/worksheets/sheet${index + 1}.xml`) ?? "";
    const [heads = new Map<string, string>(), ...rows] = rowsOf(xml, texts);
    return {
      name: plain(name),
      columns: [...heads.values()],
      rows: rows.map((row) =>
        Object.fromEntries([...row].map(([column, value]) => [heads.get(column) ?? column, value])),
      ),
    };
  });
}
