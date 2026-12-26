import {
  HOUSEHOLD_ALLOWANCE_MAX,
  HOUSEHOLD_GUESTS_MAX,
  type GuestImportCheck,
  type GuestImportLookalike,
  type GuestImportPlan,
  type GuestImportProblem,
  type GuestSide,
} from "@ampm/core";

import { fullName } from "../guest-name.js";
import type { FileTable } from "./import-file.js";
import { readRows, type ImportGuest, type ImportOffers, type ImportRow } from "./import-rows.js";

/*
 * What a family's list would add to a wedding (AC-35.2): its people in households, and whom somebody has to look at.
 * Somebody who looks like a guest on the list, or like somebody further up in the file, is left out until the team says
 * to add them all the same. Nobody is ever merged with anybody.
 */

/** A guest on the wedding's list, as far as a new one can look like them. */
export interface KnownGuest {
  readonly name: string;
  readonly household: string;
  readonly phones: readonly string[];
  readonly email: string | null;
}

export interface ImportHousehold {
  readonly name: string;
  readonly side: GuestSide;
  readonly tier: string | null;
  readonly maxAdditionalGuests: number;
  readonly guests: readonly (ImportGuest & { readonly functionIds: readonly string[] })[];
}

export interface ImportPlanned {
  readonly households: readonly ImportHousehold[];
  readonly check: GuestImportCheck;
}

/** Names as people compare them: "KABIR  sethi" is "Kabir Sethi". */
const plainName = (name: string): string => name.toLowerCase().replace(/\s+/g, " ").trim();
const nameKey = (name: string, household: string): string =>
  `${plainName(name)}\n${plainName(household)}`;

type Known = GuestImportLookalike["as"];

/** Everybody met so far, by their numbers, their address and their name. */
class Met {
  private readonly phones = new Map<string, Known>();
  private readonly emails = new Map<string, Known>();
  private readonly names = new Map<string, Known>();

  add({ name, household, phones, email }: KnownGuest, line: number | null): void {
    const known = { name, household, line };
    for (const phone of phones) if (!this.phones.has(phone)) this.phones.set(phone, known);
    if (email && !this.emails.has(email)) this.emails.set(email, known);
    const key = nameKey(name, household);
    if (!this.names.has(key)) this.names.set(key, known);
  }

  /** Whom somebody looks like. One household often has one phone, so a number within it says nothing. */
  like({
    name,
    household,
    phones,
    email,
  }: KnownGuest): Pick<GuestImportLookalike, "by" | "as"> | null {
    const isElsewhere = (known: Known | undefined): known is Known =>
      known !== undefined &&
      (known.line === null || plainName(known.household) !== plainName(household));
    const byPhone = phones.map((phone) => this.phones.get(phone)).find(isElsewhere);
    if (byPhone) return { by: "phone", as: byPhone };
    const byEmail = email ? this.emails.get(email) : undefined;
    if (isElsewhere(byEmail)) return { by: "email", as: byEmail };
    const byName = this.names.get(nameKey(name, household));
    return byName ? { by: "name", as: byName } : null;
  }
}

const householdOf = (row: ImportRow): string => row.household ?? fullName(row.guest);

const asKnown = (row: ImportRow): KnownGuest => ({
  name: fullName(row.guest),
  household: householdOf(row),
  phones: [row.guest.phone, row.guest.whatsappNumber].filter((phone) => phone !== null),
  email: row.guest.email,
});

function lookalikesOf(
  rows: readonly ImportRow[],
  known: readonly KnownGuest[],
  addAnyway: ReadonlySet<number>,
): GuestImportLookalike[] {
  const met = new Met();
  for (const guest of known) met.add(guest, null);
  return rows.flatMap((row) => {
    const guest = asKnown(row);
    const like = met.like(guest);
    met.add(guest, row.line);
    if (!like) return [];
    const { line } = row;
    const isAdded = addAnyway.has(line);
    return [{ line, name: guest.name, household: guest.household, ...like, isAdded }];
  });
}

/** The people of each household, in the order of the file; whoever has none is one of their own. */
function byHousehold(rows: readonly ImportRow[]): ImportRow[][] {
  const groups = new Map<string, ImportRow[]>();
  for (const row of rows) {
    const key = row.household === null ? `line ${row.line}` : `name ${plainName(row.household)}`;
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return [...groups.values()];
}

const columnOf = (plan: GuestImportPlan, field: "household" | "people"): number =>
  plan.columns.find((column) => column.field === field)?.index ?? 0;

/** One household of the file, and what is wrong with its size. */
function householdFrom(
  all: readonly ImportRow[],
  plan: GuestImportPlan,
): { readonly household: ImportHousehold; readonly problems: GuestImportProblem[] } {
  const rows = all.slice(0, HOUSEHOLD_GUESTS_MAX);
  const problems = all.slice(HOUSEHOLD_GUESTS_MAX).map((row) => ({
    line: row.line,
    column: columnOf(plan, "household"),
    name: fullName(row.guest),
    text: householdOf(row),
    message: `More than ${HOUSEHOLD_GUESTS_MAX} people in one household. Write a name of their own for some of them.`,
    isLeftOut: true,
  }));
  const first = rows[0]!;
  const saying = rows.find(({ people }) => people !== null);
  const more = Math.max((saying?.people ?? 0) - rows.length, 0);
  if (saying && more > HOUSEHOLD_ALLOWANCE_MAX) {
    problems.push({
      line: saying.line,
      column: columnOf(plan, "people"),
      name: fullName(saying.guest),
      text: String(saying.people),
      message: `A household may add up to ${HOUSEHOLD_ALLOWANCE_MAX} people by itself. That is what it gets.`,
      isLeftOut: false,
    });
  }
  const household = {
    name: householdOf(first),
    side: rows.find(({ side }) => side !== null)?.side ?? plan.side,
    tier: rows.find(({ tier }) => tier !== null)?.tier ?? plan.tier,
    maxAdditionalGuests: Math.min(more, HOUSEHOLD_ALLOWANCE_MAX),
    guests: rows.map(({ guest, functionIds }) => ({ ...guest, functionIds: [...functionIds] })),
  };
  return { household, problems };
}

function checkOf(
  people: number,
  households: readonly ImportHousehold[],
  known: readonly KnownGuest[],
): Omit<GuestImportCheck, "problems" | "problemCount" | "lookalikes" | "blankHouseholds"> {
  const guests = households.flatMap((household) => household.guests);
  const names = new Set(known.map(({ household }) => plainName(household)));
  const [largest] = households.toSorted((one, other) => other.guests.length - one.guests.length);
  return {
    households: households.length,
    guests: guests.length,
    leftOut: people - guests.length,
    withPhone: guests.filter(({ phone, whatsappNumber }) => phone ?? whatsappNumber).length,
    largest: largest ? { name: largest.name, guests: largest.guests.length } : null,
    householdsNamedAlike: households.filter(({ name }) => names.has(plainName(name))).length,
  };
}

/**
 * What the file adds by the team's plan. Pure, so the check and the adding cannot differ but by what changed on the
 * wedding meanwhile: whoever looks like a guest added since is left out.
 *
 * @example
 * const { households, check } = planImport(table, plan, { functions, tiers }, known);
 */
export function planImport(
  table: FileTable,
  plan: GuestImportPlan,
  offers: ImportOffers,
  known: readonly KnownGuest[],
): ImportPlanned {
  const read = readRows(table, plan, offers);
  const lookalikes = lookalikesOf(read.rows, known, new Set(plan.addAnyway));
  const leftOut = new Set(lookalikes.flatMap(({ line, isAdded }) => (isAdded ? [] : [line])));
  const groups = byHousehold(read.rows.filter(({ line }) => !leftOut.has(line)));
  const built = groups.map((rows) => householdFrom(rows, plan));
  const households = built.map(({ household }) => household);
  const problems = [...read.problems, ...built.flatMap((one) => one.problems)].toSorted(
    (one, other) => one.line - other.line,
  );
  const { blankHouseholds } = read;
  const check = { ...checkOf(table.rows.length, households, known), lookalikes, blankHouseholds };
  return { households, check: { ...check, problems, problemCount: problems.length } };
}
