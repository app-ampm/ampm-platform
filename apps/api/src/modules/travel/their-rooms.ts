import type { ArrivalRoom } from "@ampm/core";

import type { RoomRow } from "../rooms/board/rooming.repository.js";

/* The rooms of those who come or leave, as whoever meets them or sees them off reads them (D-390, D-424). */

/** One room, with the name of its hotel. */
export const toTheirRoom = (
  row: Pick<RoomRow, "hotelId" | "category" | "roomNumber" | "status">,
  hotels: readonly { readonly id: string; readonly name: string }[],
): ArrivalRoom => ({
  hotel: hotels.find(({ id }) => id === row.hotelId)?.name ?? "",
  kind: row.category.name,
  number: row.roomNumber,
  isConfirmed: row.status !== "requested" && row.status !== "proposed",
});

const byNumber = new Intl.Collator("en", { numeric: true });

/** "9" before "10", and one without a number first. */
export const byRoomNumber = (
  one: Pick<ArrivalRoom, "number">,
  other: Pick<ArrivalRoom, "number">,
): number => byNumber.compare(one.number ?? "", other.number ?? "");
