import {
  intoFunction,
  type ProgrammeItem,
  type ProgrammeItemCreateRequest,
  type ProgrammeItemUpdateRequest,
} from "@ampm/core";

import type { StoredFields } from "../../common/changes.js";
import { clockTime, storedTime } from "../../db/stored-times.js";
import type { ProgrammeItemData, ProgrammeItemRow } from "./function-programme.repository.js";

/** One line of a programme for the team. */
function toItem(row: ProgrammeItemRow): ProgrammeItem {
  return {
    id: row.id,
    startTime: clockTime(row.startTime),
    endTime: row.endTime === null ? null : clockTime(row.endTime),
    title: row.title,
    description: row.description,
    clientVisible: row.clientVisible,
  };
}

/**
 * A programme in the order it happens, past midnight included; two lines that start together stay in the
 * order they were added.
 */
export function toProgramme(
  rows: readonly ProgrammeItemRow[],
  functionStart: Date | null,
): ProgrammeItem[] {
  const start = functionStart === null ? null : clockTime(functionStart);
  return rows
    .map(toItem)
    .sort((a, b) => intoFunction(a.startTime, start) - intoFunction(b.startTime, start));
}

/** A programme for the family: who reads a line is the team's own business. */
export const toClientProgramme = (
  rows: readonly ProgrammeItemRow[],
  functionStart: Date | null,
): Omit<ProgrammeItem, "clientVisible">[] =>
  toProgramme(rows, functionStart).map(({ clientVisible: _shared, ...item }) => item);

/** A stored line as an edit would send it, for what the edit changes. */
export function lineAsSent(row: ProgrammeItemRow): StoredFields<ProgrammeItemUpdateRequest> {
  const { id: _id, ...item } = toItem(row);
  return item;
}

const toStoredTime = (time: string | null): Date | null =>
  time === null ? null : storedTime(time);

/** The fields of an edit as they are stored; one that is not sent stays out. */
export function toLinePatch(request: ProgrammeItemUpdateRequest): Partial<ProgrammeItemData> {
  const { startTime, endTime, title, description, clientVisible } = request;
  return {
    ...(startTime === undefined ? {} : { startTime: storedTime(startTime) }),
    ...(endTime === undefined ? {} : { endTime: toStoredTime(endTime) }),
    ...(title === undefined ? {} : { title }),
    ...(description === undefined ? {} : { description }),
    ...(clientVisible === undefined ? {} : { clientVisible }),
  };
}

/** A new line as it is stored. */
export const toLineData = (
  { startTime, endTime, title, description }: ProgrammeItemCreateRequest,
  clientVisible: boolean,
): ProgrammeItemData => ({
  startTime: storedTime(startTime),
  endTime: toStoredTime(endTime),
  title,
  description,
  clientVisible,
});
