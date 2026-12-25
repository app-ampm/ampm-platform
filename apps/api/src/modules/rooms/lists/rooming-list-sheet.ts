import { nightsOf } from "@ampm/core";
import { variantFields } from "@ampm/policy";

import type { Cell, Sheet, SheetColumn } from "../../../common/workbook/workbook.js";
import { HOTEL_LIST, LIST_REPORT } from "../room-keys.js";
import type { ListedRoom } from "./listed-rooms.js";

interface Column extends SheetColumn {
  /** Which of the fields the matrix allows it is (§5.16); a column of another one is never written. */
  readonly field: string;
  readonly cell: (room: ListedRoom) => Cell;
}

const COLUMNS: readonly Column[] = [
  {
    field: "names",
    header: "Guests",
    width: 60,
    cell: ({ people }) => people.map(({ name }) => name).join(", "),
  },
  { field: "room_category", header: "Room", width: 28, cell: ({ category }) => category.name },
  { field: "dates", header: "Arrives", width: 13, cell: ({ checkIn }) => ({ day: checkIn }) },
  { field: "dates", header: "Leaves", width: 13, cell: ({ checkOut }) => ({ day: checkOut }) },
  { field: "dates", header: "Nights", width: 8, cell: (room) => ({ count: nightsOf(room) }) },
];

/**
 * The list a hotel gets (AC-30.4): a row for each room with who is in it, its kind and its nights. No number, wing or
 * floor, for those are the hotel's; and nothing of a guest but the name.
 */
export function roomingListSheet(rooms: readonly ListedRoom[]): Sheet {
  const allowed = variantFields(LIST_REPORT, HOTEL_LIST);
  const columns = COLUMNS.filter(({ field }) => allowed.includes(field));
  return {
    name: "Rooming list",
    columns: columns.map(({ header, width }) => ({ header, width })),
    rows: rooms.map((room) => columns.map(({ cell }) => cell(room))),
  };
}
