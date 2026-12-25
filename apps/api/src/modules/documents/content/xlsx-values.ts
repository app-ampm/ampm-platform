import {
  forEachRelationship,
  forEachTag,
  type Relationship,
  resolveTarget,
} from "./ooxml-parts.js";
import { isOfficeDocument, ooxmlRelationship } from "./ooxml-rules.js";
import { refuse } from "./refusal.js";
import { type SheetLimits, SheetScan, StringsScan, type ValueRow } from "./sheet-scan.js";
import { readZip, type ZipEntry } from "./zip.js";
import { ExpansionBudget, inflateEntry, readEntry } from "./zip-inflate.js";
import { opcKey } from "./zip-names.js";

/*
 * What the sheets of an Excel file say (D-360), for a file that has passed `inspectContent`. Only the parts a value can
 * be in are inflated, with a budget far below a document's: a list of people is small, whatever else its file holds.
 */

/** The most the texts and the sheets may come to, unpacked. */
export const MAX_VALUES_EXPANSION = 48 * 1024 * 1024;
const SHEETS_MAX = 30;

export interface ValueSheet {
  readonly name: string;
  /** Its rows with something in them; one more than the limit when it has more. */
  readonly rows: readonly ValueRow[];
  /** How many columns it uses, over the limit when it has more than are kept. */
  readonly width: number;
}

interface SheetTag {
  readonly name: string;
  readonly relationshipId: string;
}

class Workbook {
  private readonly byKey: ReadonlyMap<string, ZipEntry>;
  private readonly budget = new ExpansionBudget(MAX_VALUES_EXPANSION);

  constructor(private readonly bytes: Buffer) {
    this.byKey = new Map(readZip(bytes).map((entry) => [opcKey(entry.name), entry]));
  }

  /** A small part, read whole; null when the file has none of that name. */
  async read(name: string): Promise<Buffer | null> {
    const entry = this.byKey.get(opcKey(name));
    return entry ? readEntry(this.bytes, entry, this.budget, "file_damaged") : null;
  }

  async scan(name: string, scan: StringsScan | SheetScan): Promise<void> {
    const entry = this.byKey.get(opcKey(name));
    if (!entry) return;
    await inflateEntry(this.bytes, entry, this.budget, (chunk) => scan.scanner.write(chunk));
    scan.scanner.end();
  }

  /** Where a part's relationships lead, by their ids. */
  async relationships(part: string): Promise<(Relationship & { readonly id: string })[]> {
    const slash = part.lastIndexOf("/") + 1;
    const name = `${part.slice(0, slash)}_rels/${part.slice(slash)}.rels`;
    const xml = await this.read(name);
    if (!xml) return [];
    const ids: string[] = [];
    forEachTag(xml, name, new Set(["Relationship"]), ({ attributes }) =>
      ids.push(attributes.get("Id") ?? ""),
    );
    const found: Relationship[] = [];
    forEachRelationship(xml, name, (relationship) => found.push(relationship));
    return found.map((relationship, at) => ({ ...relationship, id: ids[at] ?? "" }));
  }
}

/** The sheets a reader sees, in the order of their tabs. */
function shownSheets(xml: Buffer, part: string): SheetTag[] {
  const sheets: SheetTag[] = [];
  forEachTag(xml, part, new Set(["sheet"]), ({ attributes }) => {
    const id = [...attributes].find(([key]) => key.endsWith(":id"))?.[1];
    const isShown = (attributes.get("state") ?? "visible") === "visible";
    if (id && isShown) sheets.push({ name: attributes.get("name") ?? "", relationshipId: id });
  });
  return sheets.slice(0, SHEETS_MAX);
}

/**
 * Every sheet a reader sees with what its cells say, a formula's last answer included. The file must have passed
 * `inspectContent` as an Excel file; a damaged one is refused with a `ContentRefusal` all the same.
 *
 * @example
 * const sheets = await readXlsxValues(bytes, { maxRows: 2_000, maxColumns: 60 });
 */
export async function readXlsxValues(bytes: Buffer, limits: SheetLimits): Promise<ValueSheet[]> {
  const book = new Workbook(bytes);
  const main = (await book.relationships("")).find(({ type }) => isOfficeDocument(type));
  const part = main && resolveTarget("", main.target);
  const xml = part ? await book.read(part) : null;
  if (!part || !xml) return refuse("file_damaged", "a workbook without its main part");
  const parts = await book.relationships(part);
  const strings = new StringsScan("the shared texts");
  const texts = parts.find(({ type }) => ooxmlRelationship(type) === "sharedstrings");
  const textsPart = texts && resolveTarget(part, texts.target);
  if (textsPart) await book.scan(textsPart, strings);
  const sheets: ValueSheet[] = [];
  for (const { name, relationshipId } of shownSheets(xml, part)) {
    const found = parts.find(({ id }) => id === relationshipId);
    const sheetPart = found && resolveTarget(part, found.target);
    if (!sheetPart || ooxmlRelationship(found.type) !== "worksheet") continue;
    const scan = new SheetScan(sheetPart, strings.strings, limits);
    await book.scan(sheetPart, scan);
    scan.finish();
    sheets.push({ name, rows: scan.rows, width: scan.width });
  }
  return sheets;
}
