import {
  dietaryPreference,
  eating,
  indiaDay,
  type DietaryPreference,
  type FunctionGivenNumbers,
  type GivenNumbers,
  type Plates,
} from "@ampm/core";

import type { Sheet, SheetColumn } from "../../../common/workbook/workbook.js";

/*
 * The numbers a hotel cooks and lays places for, as a sheet it can keep (D-381): a row for each function with what it was
 * given last, and what it was told before that. No guest, allergy or price has a column here.
 */

/** A function with the numbers given for it, the last first. */
interface GivenFor extends Pick<FunctionGivenNumbers, "name" | "date" | "startTime" | "isOff"> {
  readonly last: GivenNumbers;
  readonly before: GivenNumbers | null;
}

/** Each guest is in one of these alone, so that a row adds up to its guests: a kitchen cooks for the sum of them. */
const FOODS: Readonly<Record<DietaryPreference, string>> = {
  veg: "Vegetarian, not Jain or vegan",
  non_veg: "Non-vegetarian",
  jain: "Jain",
  vegan: "Vegan",
  eggetarian: "Eggetarian",
  other: "Other food",
};
/** Always a column, even when nobody eats it: a hotel asks for them. */
const ALWAYS: readonly (DietaryPreference | null)[] = ["veg", "non_veg", "jain"];

interface Food extends SheetColumn {
  readonly diet: DietaryPreference | null;
}

const ALL_FOODS: readonly Food[] = [
  ...dietaryPreference.options.map((diet) => ({
    diet,
    header: FOODS[diet],
    width: diet === "veg" ? 28 : 15,
  })),
  { diet: null, header: "Food not known", width: 15 },
];

const LEADING: readonly SheetColumn[] = [
  { header: "Wedding", width: 28 },
  { header: "Day", width: 13 },
  { header: "Time", width: 8 },
  { header: "Function", width: 28 },
  { header: "Guests", width: 9 },
];
const TRAILING: readonly SheetColumn[] = [
  { header: "Children, among the guests", width: 26 },
  { header: "Infants, among the guests", width: 26 },
  { header: "Given on", width: 13 },
  { header: "Given to", width: 24 },
  { header: "Guests before", width: 14 },
];

/** The functions somebody was given numbers for, each with the last and the ones before. */
export const givenFor = (functions: readonly FunctionGivenNumbers[]): GivenFor[] =>
  functions.flatMap(({ given: [last, before = null], ...fn }) =>
    last ? [{ ...fn, last, before }] : [],
  );

/**
 * The sheet of what was given last for every function. A food nobody eats has no column, but for the three every hotel
 * asks for; a function that is off says so by its name, with the numbers it was last given.
 */
export function givenNumbersSheet(wedding: string, functions: readonly GivenFor[]): Sheet {
  const foods = ALL_FOODS.filter(
    ({ diet }) => ALWAYS.includes(diet) || functions.some(({ last }) => eating(last.plates, diet)),
  );
  const count = (of: number) => ({ count: of });
  const eaten = (plates: Plates) => foods.map(({ diet }) => count(eating(plates, diet)));
  return {
    name: "Numbers",
    columns: [...LEADING, ...foods, ...TRAILING],
    rows: functions.map(({ name, date, startTime, isOff, last, before }) => [
      wedding,
      { day: date },
      startTime,
      isOff ? `${name} (called off)` : name,
      count(last.plates.guests),
      ...eaten(last.plates),
      count(last.plates.children),
      count(last.plates.infants),
      { day: indiaDay(new Date(last.givenAt)) },
      last.givenTo,
      before && count(before.plates.guests),
    ]),
  };
}
