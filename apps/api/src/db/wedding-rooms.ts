import type { Prisma } from "../generated/prisma/client.js";

/*
 * Whether a hotel still holds rooms for a wedding, for the projects module before it takes the hotel off. The rooms
 * module stands on the projects module, so that one cannot ask it: the recorded shortcut of D-063, as for functions.
 */

/** How many rooms a hotel holds for a wedding that were not given back. */
export async function roomsHeldAt(
  tx: Prisma.TransactionClient,
  projectId: string,
  hotelId: string,
): Promise<number> {
  const rows = await tx.roomBlock.findMany({
    where: { projectId, hotelId, deletedAt: null },
    select: { roomsBlocked: true, roomsReleased: true },
  });
  return rows.reduce(
    (sum, { roomsBlocked, roomsReleased }) => sum + roomsBlocked - roomsReleased,
    0,
  );
}
