import type {
  GuestFunction,
  GuestImportColumn,
  GuestImportColumnKind,
  GuestImportField,
} from "@ampm/core";

import type { FileTable } from "./import-file.js";
import { isIdentityColumn } from "./import-identity.js";

/* What each column of a family's list looks like (TW-58), by its header; the team has the last word. */

type Suggestion = GuestImportColumn["suggestion"];

/** Words as a header writes them: "Mob. No." is `mob no`. */
export const plainHeader = (header: string): string =>
  header
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();

const NEED =
  /allerg|medical|medicine|health|illness|disab|wheel ?chair|accessib|mobility|condition/;

/** The first that fits is taken, so the more exact stand first. */
const LOOKS: ReadonlyArray<readonly [GuestImportField, RegExp]> = [
  ["whatsappNumber", /whats ?app|\bwa (?:no|number)\b/],
  ["email", /e ?mail|\bmail\b/],
  [
    "phone",
    /\bmob(?:ile)?\b|\bphone\b|\bcontact\b|\bcell\b|\btel(?:ephone)?\b|^number$|मोबाइल|फोन/,
  ],
  ["salutation", /^(?:title|salutation|prefix)$/],
  ["firstName", /first name|given name/],
  ["lastName", /last name|surname/],
  [
    "people",
    /\bpax\b|\bpersons?\b|\bmembers\b|\bhead ?count\b|no of (?:people|guests)|^(?:total|count|people)$/,
  ],
  ["relationToCouple", /\brelation/],
  ["household", /\bfamily\b|\bhouse ?hold\b|\bparivar\b|परिवार/],
  ["side", /\bside\b|^(?:bride (?:or )?groom|ladka ladki)$/],
  ["dietaryPreference", /\bveg\b|\bfood\b|\bdiet|\bmeal|\bjain\b|\bkhana\b/],
  ["age", /^age\b|adult|\bchild\b|\bkids?\b/],
  ["functions", /\bfunctions?\b|\bevents?\b|invited (?:to|for)/],
  ["city", /\bcity\b|\btown\b|\bplace\b|coming from|^from$|\bshehar\b/],
  ["country", /\bcountry\b/],
  ["tier", /\bcategory\b|\btier\b|\bgroup\b|\bvip\b/],
  ["specialRequests", /\brequests?\b/],
  ["internalNotes", /\bremarks?\b|\bnotes?\b|\bcomments?\b/],
  ["name", /\bnames?\b|\bnaam\b|\bguests?\b|नाम/],
];

/** What a column is by its header and by what is in it. */
export function kindOfColumn(header: string, cells: readonly string[]): GuestImportColumnKind {
  const words = plainHeader(header);
  if (isIdentityColumn(words, cells)) return "identity";
  return NEED.test(words) ? "private" : "plain";
}

/** One of the wedding's functions, by a header that names it ("Sangeet"). */
function functionOf(header: string, functions: readonly GuestFunction[]): GuestFunction | null {
  if (header === "") return null;
  return functions.find(({ name }) => plainHeader(name) === header) ?? null;
}

const sameOf = ({ field, functionId }: NonNullable<Suggestion>): string => functionId ?? field;

/** Says what each column looks like, and never the same thing of two. */
class Suggestions {
  private readonly taken = new Set<string>();

  constructor(
    private readonly fields: ReadonlySet<GuestImportField>,
    private readonly functions: readonly GuestFunction[],
  ) {}

  next(header: string): Suggestion {
    const found = this.look(plainHeader(header));
    if (!found || !this.fields.has(found.field) || this.taken.has(sameOf(found))) return null;
    this.taken.add(sameOf(found));
    return found;
  }

  private look(header: string): Suggestion {
    const named = functionOf(header, this.functions);
    if (named) return { field: "function", functionId: named.id };
    const field = LOOKS.find(([, words]) => words.test(header))?.[0];
    return field ? { field, functionId: null } : null;
  }
}

/** The file's columns as the team matches them, each with what it looks like. */
export function columnsToMatch(
  { columns, rows }: FileTable,
  fields: readonly GuestImportField[],
  functions: readonly GuestFunction[],
): GuestImportColumn[] {
  const suggestions = new Suggestions(new Set(fields), functions);
  const first = rows.slice(0, 2);
  return columns.map(({ index, header, kind }) => {
    if (kind !== "plain") return { index, header, kind, samples: [], suggestion: null };
    const samples = first.map(({ cells }) => cells[index] || null);
    return { index, header, kind, samples, suggestion: suggestions.next(header) };
  });
}
