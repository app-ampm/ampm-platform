import { z } from "zod";

import { roomNumber } from "./rooming";

/*
 * The guests of a room at the hotel's desk (module K, TW-55, TW-56, D-423): that they were given its key, and that they
 * gave it back. Behind the wedding day's switch, beside the rooming board.
 */

/** Where the desk takes a room: `confirmed` is the way back of a check-in, and `checked_in` that of a check-out. */
export const roomDeskStatus = z.enum(["confirmed", "checked_in", "checked_out"]);
export type RoomDeskStatus = z.infer<typeof roomDeskStatus>;

export const roomDeskRequest = z
  .object({
    status: roomDeskStatus,
    /** Where the room stood for whoever pressed; refused when it has moved since. */
    seen: roomDeskStatus,
    /** The number the desk gave them with the key; left out, the room keeps the one it has. */
    number: roomNumber.optional(),
  })
  .strict();
export type RoomDeskRequest = z.infer<typeof roomDeskRequest>;
export type RoomDeskInput = z.input<typeof roomDeskRequest>;
