import type { DayFunction, FunctionStart } from "@ampm/core";

import { clockTime, isoDay } from "../../db/stored-times.js";
import type { WeddingFunctionRow } from "./wedding-functions.repository.js";
import { venueNamed } from "./wedding-functions.view.js";

/** When a stored function starts, as its checks and its cues count from it. */
export const startOf = (row: {
  readonly functionDate: Date;
  readonly startTime: Date | null;
}): FunctionStart => ({
  functionDate: isoDay(row.functionDate),
  startTime: row.startTime && clockTime(row.startTime),
});

/** A function as the pages of the day head their parts. */
export const toDayFunction = (row: WeddingFunctionRow): DayFunction => ({
  id: row.id,
  name: row.name,
  typeKey: row.functionType.typeKey,
  ...startOf(row),
  venue: venueNamed(row)?.name ?? null,
  wentLiveAt: row.wentLiveAt?.toISOString() ?? null,
  endedAt: row.endedAt?.toISOString() ?? null,
});
