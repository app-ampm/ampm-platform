import {
  dietaryPreference,
  type DietaryPreference,
  type FunctionGivenNumbers,
  type FunctionHeadcount,
  type GiveNumbersRequest,
  type GivenNumbers,
  type Plates,
} from "@ampm/core";

import { clockTime, isoDay } from "../../../db/stored-times.js";
import type { GivenForFunctionRow, GivenRow, StoredPlates } from "./given-numbers.repository.js";

type FoodColumn = Exclude<keyof StoredPlates, "guaranteedCount" | "children" | "infants">;

const COLUMN: Readonly<Record<DietaryPreference, FoodColumn>> = {
  veg: "veg",
  non_veg: "nonVeg",
  jain: "jain",
  vegan: "vegan",
  eggetarian: "eggetarian",
  other: "otherFood",
};
const DIETS = [...dietaryPreference.options, null] as const;

const columnOf = (diet: DietaryPreference | null): FoodColumn =>
  diet === null ? "foodUnknown" : COLUMN[diet];

/** Nobody: what a function that is off is cooked for. */
const NOBODY: Plates = { guests: 0, diets: [], children: 0, infants: 0 };

/**
 * Numbers as they are stored: one for each kind of food, and their sum.
 *
 * @example
 * toStored({ diets: [{ diet: "veg", guests: 40 }, { diet: null, guests: 2 }], children: 5, infants: 0 });
 * // { guaranteedCount: 42, veg: 40, foodUnknown: 2, nonVeg: 0, …, children: 5, infants: 0 }
 */
export function toStored({
  diets,
  children,
  infants,
}: Pick<GiveNumbersRequest, "diets" | "children" | "infants">): StoredPlates {
  const foods: Record<FoodColumn, number> = {
    veg: 0,
    nonVeg: 0,
    jain: 0,
    vegan: 0,
    eggetarian: 0,
    otherFood: 0,
    foodUnknown: 0,
  };
  for (const { diet, guests } of diets) foods[columnOf(diet)] = guests;
  const guaranteedCount = diets.reduce((sum, { guests }) => sum + guests, 0);
  return { ...foods, guaranteedCount, children, infants };
}

const toPlates = (row: StoredPlates): Plates => ({
  guests: row.guaranteedCount,
  diets: DIETS.map((diet) => ({ diet, guests: row[columnOf(diet)] })).filter(
    ({ guests }) => guests > 0,
  ),
  children: row.children,
  infants: row.infants,
});

const toGiven = ({ id, givenTo, givenAt, giver, ...row }: GivenRow): GivenNumbers => ({
  id,
  plates: toPlates(row),
  givenTo,
  givenAt: givenAt.toISOString(),
  givenBy: giver,
});

/** Those that come to a function that goes ahead, as they answered by now. */
const standing = (
  { id, name, kind, date, startTime, coming, diets, children, infants }: FunctionHeadcount,
  given: readonly GivenRow[],
): FunctionGivenNumbers => ({
  id,
  name,
  kind,
  date,
  startTime,
  isOff: false,
  now: { guests: coming, diets, children, infants },
  given: given.map(toGiven),
});

function calledOff(rows: readonly GivenForFunctionRow[]): FunctionGivenNumbers[] {
  const [first] = rows;
  if (!first) return [];
  const { id, name, functionDate, startTime, functionType } = first.weddingFunction;
  const kind = functionType.typeKey;
  const time = startTime && clockTime(startTime);
  const about = { id, name, kind, date: isoDay(functionDate), startTime: time };
  return [{ ...about, isOff: true, now: NOBODY, given: rows.map(toGiven) }];
}

/** Where a function stands in the wedding: by its day, then its time, one without a time after the others. */
const placeOf = ({ date, startTime }: FunctionGivenNumbers): string =>
  `${date} ${startTime ?? "~"}`;

/**
 * Every function that goes ahead, and those that are off but that somebody was given numbers for, the soonest first.
 *
 * @param rows all the numbers given on the wedding, the last first
 */
export function byFunction(
  headcounts: readonly FunctionHeadcount[],
  rows: readonly GivenForFunctionRow[],
): FunctionGivenNumbers[] {
  const given = new Map<string, GivenForFunctionRow[]>();
  for (const row of rows) {
    const { id } = row.weddingFunction;
    given.set(id, [...(given.get(id) ?? []), row]);
  }
  const goAhead = headcounts.map((each) => standing(each, given.get(each.id) ?? []));
  const known = new Set(headcounts.map(({ id }) => id));
  const off = [...given].flatMap(([id, own]) => (known.has(id) ? [] : calledOff(own)));
  return [...goAhead, ...off].sort((a, b) => placeOf(a).localeCompare(placeOf(b), "en"));
}
