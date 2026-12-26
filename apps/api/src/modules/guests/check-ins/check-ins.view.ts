import type { CheckInHome, FunctionCheckIns } from "@ampm/core";

import { toDayFunction } from "../../functions/day-function.view.js";
import type { WeddingFunctionRow } from "../../functions/wedding-functions.repository.js";
import type { HomeRow, InsideRow } from "./check-ins.repository.js";

/** Whom functions expect, and who is in at them. */
export interface AtTheDoor {
  readonly expected: readonly { readonly functionId: string; readonly guestId: string }[];
  readonly inside: readonly InsideRow[];
}

export function toFunctionCheckIns(
  row: WeddingFunctionRow,
  { expected, inside }: AtTheDoor,
): FunctionCheckIns {
  const isHere = ({ functionId }: { readonly functionId: string }): boolean =>
    functionId === row.id;
  return {
    function: toDayFunction(row),
    expected: expected.filter(isHere).map(({ guestId }) => guestId),
    inside: inside.filter(isHere).map(({ guestId, cameAt, checker }) => ({
      ...{ guestId, at: cameAt.toISOString(), by: checker.name },
    })),
  };
}

export const toCheckInHome = ({ guests, ...home }: HomeRow): CheckInHome => ({
  ...home,
  guests: guests.map(({ attendance, ...guest }) => ({ ...guest, replies: attendance })),
});
