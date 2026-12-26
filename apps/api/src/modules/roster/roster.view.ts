import { onSiteRole, type Shift, type ShiftElsewhere } from "@ampm/core";

import type { ShiftRow, TimeRow } from "./shifts.repository.js";

/** Something of it is new to whoever is on it: its times as they stand, or that they are off it. */
const isToTell = ({ status, toldAt }: ShiftRow): boolean =>
  status === "planned" || (status === "cancelled" && toldAt !== null);

/** One shift for whoever writes the roster. */
export const toShift = (row: ShiftRow): Shift => ({
  id: row.id,
  person: { id: row.userId, name: row.user.name },
  functionId: row.functionId,
  role: onSiteRole.parse(row.onSiteRole),
  startsAt: row.shiftStart.toISOString(),
  endsAt: row.shiftEnd.toISOString(),
  notes: row.notes,
  status: row.status,
  isToTell: isToTell(row),
  onDutyAt: row.onDutyAt?.toISOString() ?? null,
  offDutyAt: row.offDutyAt?.toISOString() ?? null,
  version: row.version,
});

/** The same for whoever is on it: that a change of it waits to be sent is the roster's business. */
export const toOwnShift = (row: ShiftRow): Shift => ({ ...toShift(row), isToTell: false });

/** A time at another wedding, which stays unnamed. */
export const toElsewhere = ({ userId, shiftStart, shiftEnd }: TimeRow): ShiftElsewhere => ({
  userId,
  startsAt: shiftStart.toISOString(),
  endsAt: shiftEnd.toISOString(),
});
