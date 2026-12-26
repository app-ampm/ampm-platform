import {
  guestImportField,
  type DietaryPreference,
  type GuestAgeBand,
  type GuestFunction,
  type GuestImportBlankHousehold,
  type GuestImportField,
  type GuestImportPlan,
  type GuestImportPlannedColumn,
  type GuestImportProblem,
  type GuestSide,
} from "@ampm/core";

import { fullName } from "../guest-name.js";
import {
  ageOf,
  emailOf,
  foodOf,
  nameOf,
  peopleOf,
  phoneOf,
  sideOf,
  textUpTo,
  wordsUpTo,
  yesOf,
  type CellRead,
} from "./import-cells.js";
import { plainHeader } from "./import-columns.js";
import type { FileTable, TableRow } from "./import-file.js";

/* One row of a family's list as a person, by what the team said each column is. */

/** What the wedding offers a list: its functions, and AMPM's guest groups. */
export interface ImportOffers {
  readonly functions: readonly GuestFunction[];
  readonly tiers: readonly string[];
}

/** A guest as they will be kept, beside whose they are and what they are asked to. */
export interface ImportGuest {
  salutation: string | null;
  firstName: string;
  lastName: string | null;
  relationToCouple: string | null;
  ageBand: GuestAgeBand;
  age: number | null;
  phone: string | null;
  whatsappNumber: string | null;
  email: string | null;
  city: string | null;
  country: string | null;
  dietaryPreference: DietaryPreference | null;
  specialRequests: string | null;
  allergiesText: string | null;
  accessibilityNeeds: string | null;
  internalNotes: string | null;
}

export interface ImportRow {
  readonly line: number;
  readonly guest: ImportGuest;
  /** As the file has it; null for somebody who is a household of their own. */
  household: string | null;
  side: GuestSide | null;
  tier: string | null;
  /** How many the household is in all, where the file says. */
  people: number | null;
  readonly functionIds: Set<string>;
}

export interface ReadRows {
  /** Everybody who has a name. */
  readonly rows: readonly ImportRow[];
  readonly problems: readonly GuestImportProblem[];
  /** How many of them have a blank household below one that is not. */
  readonly blankHouseholds: number;
}

const NO_NAME = "There is no name here. Write one.";

const newRow = (line: number, functionIds: readonly string[]): ImportRow => ({
  line,
  guest: {
    salutation: null,
    firstName: "",
    lastName: null,
    relationToCouple: null,
    ageBand: "adult",
    age: null,
    phone: null,
    whatsappNumber: null,
    email: null,
    city: null,
    country: null,
    dietaryPreference: null,
    specialRequests: null,
    allergiesText: null,
    accessibilityNeeds: null,
    internalNotes: null,
  },
  household: null,
  side: null,
  tier: null,
  people: null,
  functionIds: new Set(functionIds),
});

/** Keeps what a cell reads as, and answers what is wrong with it. */
type Reader = (
  text: string,
  row: ImportRow,
  offers: ImportOffers,
  column: GuestImportPlannedColumn,
) => string | undefined;

function keep<T>(read: CellRead<T>, take: (value: T) => void): string | undefined {
  if ("value" in read) take(read.value);
  return read.problem;
}

/** A reader of plain words into one of the guest's own fields. */
const words =
  (
    field: "salutation" | "firstName" | "lastName" | "relationToCouple" | "city" | "country",
    max: number,
  ): Reader =>
  (text, { guest }) =>
    keep(wordsUpTo(max, text), (value) => {
      guest[field] = value;
    });

const text =
  (
    field: "specialRequests" | "allergiesText" | "accessibilityNeeds" | "internalNotes",
    max: number,
  ): Reader =>
  (said, { guest }) =>
    keep(textUpTo(max, said), (value) => {
      guest[field] = value;
    });

const BETWEEN_FUNCTIONS = /[,;/+&|\n]|\band\b/i;
const EVERYTHING = new Set(["all", "all functions", "all events", "everything", "yes", "sab"]);

/** The functions a cell names, one or several; "All" is every one. */
function readFunctions(said: string, row: ImportRow, { functions }: ImportOffers) {
  const named = said.split(BETWEEN_FUNCTIONS).map(plainHeader).filter(Boolean);
  const unknown: string[] = [];
  for (const name of named) {
    const found = EVERYTHING.has(name)
      ? functions
      : functions.filter((one) => plainHeader(one.name) === name || one.kind === name);
    if (found.length === 0) unknown.push(name);
    for (const { id } of found) row.functionIds.add(id);
  }
  if (unknown.length === 0) return undefined;
  return `This wedding has no function called ${unknown.map((name) => `“${name}”`).join(", ")}.`;
}

const READERS: Readonly<Record<GuestImportField, Reader>> = {
  name: (said, { guest }) => keep(nameOf(said), (name) => Object.assign(guest, name)),
  firstName: words("firstName", 100),
  lastName: words("lastName", 100),
  salutation: words("salutation", 32),
  household: (said, row) =>
    keep(wordsUpTo(255, said), (value) => {
      row.household = value;
    }),
  people: (said, row) =>
    keep(peopleOf(said), (value) => {
      row.people = value;
    }),
  side: (said, row) =>
    keep(sideOf(said), (value) => {
      row.side = value;
    }),
  tier: (said, row, { tiers }) => {
    row.tier = tiers.find((tier) => plainHeader(tier) === plainHeader(said)) ?? null;
    return row.tier === null ? `Write one of these: ${tiers.join(", ")}.` : undefined;
  },
  relationToCouple: words("relationToCouple", 255),
  age: (said, { guest }) => keep(ageOf(said), (age) => Object.assign(guest, age)),
  phone: (said, { guest }) =>
    keep(phoneOf(said), (value) => {
      guest.phone = value;
    }),
  whatsappNumber: (said, { guest }) =>
    keep(phoneOf(said), (value) => {
      guest.whatsappNumber = value;
    }),
  email: (said, { guest }) =>
    keep(emailOf(said), (value) => {
      guest.email = value;
    }),
  city: words("city", 100),
  country: words("country", 100),
  dietaryPreference: (said, { guest }) =>
    keep(foodOf(said), (value) => {
      guest.dietaryPreference = value;
    }),
  functions: readFunctions,
  function: (said, row, _offers, { functionId }) =>
    keep(yesOf(said), (isComing) => {
      if (isComing && functionId) row.functionIds.add(functionId);
    }),
  specialRequests: text("specialRequests", 2_000),
  allergiesText: text("allergiesText", 2_000),
  accessibilityNeeds: text("accessibilityNeeds", 2_000),
  internalNotes: text("internalNotes", 10_000),
};

/** The name first, and what is more exact after it: a last name of its own column stands over the one in the name. */
const inOrder = (columns: readonly GuestImportPlannedColumn[]): GuestImportPlannedColumn[] =>
  columns.toSorted(
    (one, other) =>
      guestImportField.options.indexOf(one.field) - guestImportField.options.indexOf(other.field),
  );

const placeKey = (line: number, column: number): string => `${line}:${column}`;

const isNamed = ({ guest }: ImportRow): boolean => guest.firstName !== "";

/** Puts whoever has a blank household in that of the row above, if they are to be; answers how many there are. */
function lookAbove(rows: readonly ImportRow[], blank: GuestImportBlankHousehold): number {
  let above: string | null = null;
  let count = 0;
  for (const row of rows) {
    if (row.household !== null) above = row.household;
    else if (above !== null) {
      if (isNamed(row)) count += 1;
      if (blank === "above") row.household = above;
    }
  }
  return count;
}

/** What each row says, with the team's own words in place of the file's where they put something right. */
export function readRows(
  { rows }: FileTable,
  plan: Pick<GuestImportPlan, "columns" | "fixes" | "functionIds" | "blankHousehold">,
  offers: ImportOffers,
): ReadRows {
  const columns = inOrder(plan.columns);
  const fixes = new Map(plan.fixes.map((fix) => [placeKey(fix.line, fix.column), fix.text]));
  const nameColumn = columns[0]?.index ?? 0;
  const read = (from: TableRow): { row: ImportRow; problems: GuestImportProblem[] } => {
    const row = newRow(from.line, plan.functionIds);
    const faults = columns.flatMap((column) => {
      const said = fixes.get(placeKey(from.line, column.index)) ?? from.cells[column.index] ?? "";
      const message = said === "" ? undefined : READERS[column.field](said, row, offers, column);
      return message === undefined ? [] : [{ column: column.index, text: said, message }];
    });
    const name = fullName(row.guest) || null;
    if (name === null && !faults.some(({ column }) => column === nameColumn)) {
      faults.unshift({ column: nameColumn, text: "", message: NO_NAME });
    }
    const isNameless = !isNamed(row);
    const problems = faults.map((fault) => ({
      line: from.line,
      name,
      ...fault,
      isLeftOut: isNameless && fault.column === nameColumn,
    }));
    return { row, problems };
  };
  const all = rows.map(read);
  const said = all.map(({ row }) => row);
  return {
    // The row a household is named on may have no guest of its own.
    blankHouseholds: lookAbove(said, plan.blankHousehold),
    rows: said.filter(isNamed),
    problems: all.flatMap(({ problems }) => problems),
  };
}
