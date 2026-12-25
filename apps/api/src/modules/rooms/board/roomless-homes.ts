import type { HomeWithoutRoom } from "@ampm/core";

import { homesOf } from "../../guests/homes-by-name.js";
import type { RoomlessRow } from "./household-rooms.repository.js";

/** People without a room as the homes they belong to, by name, each with what it said of where it stays. */
export const roomlessHomes = (rows: readonly RoomlessRow[]): HomeWithoutRoom[] =>
  homesOf(rows, ({ needsRoom, wishes }) => ({ needsRoom, wishes }));
