import type { GivenRoomingList, HotelRoomingList, RoomOnBoard, TakenRoomingList } from "@ampm/core";

import {
  asStored,
  changesBetween,
  guestsIn,
  isAsItWas,
  leftOutOf,
  listedRooms,
  storedRooms,
} from "./listed-rooms.js";
import type { RoomingListRow } from "./rooming-lists.repository.js";

const toTaken = (row: RoomingListRow): TakenRoomingList => ({
  id: row.id,
  rooms: row.roomCount,
  guests: row.guestCount,
  takenAt: row.takenAt.toISOString(),
  takenBy: row.taker,
});

const toGiven = (row: RoomingListRow): GivenRoomingList[] =>
  row.givenTo !== null && row.givenAt !== null && row.giver !== null
    ? [
        {
          ...toTaken(row),
          givenTo: row.givenTo,
          givenAt: row.givenAt.toISOString(),
          givenBy: row.giver,
        },
      ]
    : [];

/**
 * One hotel's list as it would be by now, beside those it got.
 *
 * @param rooms its rooms on the board
 * @param rows its lists, the last taken first
 */
export function toHotelList(
  hotel: HotelRoomingList["hotel"],
  rooms: readonly RoomOnBoard[],
  rows: readonly RoomingListRow[],
): HotelRoomingList {
  const listed = listedRooms(rooms);
  const now = asStored(listed);
  const since = (row: RoomingListRow) => changesBetween(storedRooms.parse(row.rooms), now);
  const [last] = rows;
  const given = rows.flatMap(toGiven).sort((a, b) => b.givenAt.localeCompare(a.givenAt));
  const lastGiven = rows.find(({ id }) => id === given[0]?.id);
  return {
    hotel,
    now: {
      rooms: listed.length,
      guests: guestsIn(listed),
      apart: listed.filter(({ isApart }) => isApart).length,
    },
    leftOut: leftOutOf(rooms),
    taken:
      last && last.givenAt === null
        ? { ...toTaken(last), isCurrent: isAsItWas(since(last)) }
        : null,
    given,
    since: lastGiven ? since(lastGiven) : null,
  };
}
