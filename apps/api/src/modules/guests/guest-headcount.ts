import {
  dietaryPreference,
  type AttendanceStatus,
  type DietaryPreference,
  type FunctionHeadcount,
  type GuestAgeBand,
  type GuestFunction,
} from "@ampm/core";

import { clockTime, isoDay } from "../../db/stored-times.js";
import type { StandingFunction } from "./guest-invites.repository.js";

/** A wedding's function, before anybody is counted. */
export type CountedFunction = GuestFunction & Pick<FunctionHeadcount, "startTime">;

/** A function of a wedding as its numbers name it: its day, and its time once somebody has set one. */
export const toCountedFunction = ({
  id,
  name,
  functionDate,
  startTime,
  functionType,
}: StandingFunction): CountedFunction => ({
  id,
  name,
  kind: functionType.typeKey,
  date: isoDay(functionDate),
  startTime: startTime && clockTime(startTime),
});

/** How many of a function's guests answered alike, eat alike and are of one age. */
export interface AnswerCount {
  readonly functionId: string;
  readonly status: AttendanceStatus;
  readonly diet: DietaryPreference | null;
  readonly ageBand: GuestAgeBand;
  readonly guests: number;
}

const DIETS = [...dietaryPreference.options, null] as const;

/**
 * A function's numbers out of its counted answers: always the same for the same answers, in whatever order they come.
 *
 * @example
 * functionHeadcountOf(sangeet, [{ functionId: sangeet.id, status: "attending", diet: "veg", ageBand: "adult", guests: 4 }]);
 * // { ...sangeet, invited: 4, coming: 4, notComing: 0, maybe: 0, noReply: 0, diets: [{ diet: "veg", guests: 4 }], … }
 */
export function functionHeadcountOf(
  of: CountedFunction,
  counts: readonly AnswerCount[],
): FunctionHeadcount {
  const own = counts.filter(({ functionId }) => functionId === of.id);
  const sum = (which: (row: AnswerCount) => boolean): number =>
    own.filter(which).reduce((total, { guests }) => total + guests, 0);
  const answered = (status: AttendanceStatus): number => sum((row) => row.status === status);
  const coming = (which: (row: AnswerCount) => boolean): number =>
    sum((row) => row.status === "attending" && which(row));
  return {
    ...of,
    invited: sum(() => true),
    coming: answered("attending"),
    notComing: answered("not_attending"),
    maybe: answered("tentative"),
    noReply: answered("no_response"),
    diets: DIETS.map((diet) => ({ diet, guests: coming((row) => row.diet === diet) })).filter(
      ({ guests }) => guests > 0,
    ),
    children: coming(({ ageBand }) => ageBand === "child"),
    infants: coming(({ ageBand }) => ageBand === "infant"),
  };
}
