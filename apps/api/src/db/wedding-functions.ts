import type { Prisma } from "../generated/prisma/client.js";

/*
 * What a wedding's own record needs of its functions before it changes: a hotel or a venue is not taken off
 * while a function is held there, nor the dates settled with a function outside them. The functions module
 * stands on the projects module, so the projects module cannot ask it; these reads are the recorded
 * cross-module shortcut of D-063, kept here once. Cancelled functions stand in nobody's way.
 */

const STANDING = { deletedAt: null, status: { not: "cancelled" } } as const;
const SOONEST = [
  { functionDate: "asc" },
  { id: "asc" },
] as const satisfies Prisma.WeddingFunctionOrderByWithRelationInput[];

/** Which place is asked about: one of the wedding's hotels, any venue of it, or a venue outside them. */
export type FunctionPlace = { readonly hotelId: string } | { readonly externalVenueId: string };

/** The names of the wedding's functions held at a place, the soonest first. */
export async function functionsHeldAt(
  tx: Prisma.TransactionClient,
  projectId: string,
  place: FunctionPlace,
): Promise<string[]> {
  const held = "hotelId" in place ? { hotelVenue: { hotelId: place.hotelId } } : { ...place };
  const rows = await tx.weddingFunction.findMany({
    where: { ...STANDING, projectId, ...held },
    orderBy: [...SOONEST],
    select: { name: true },
  });
  return rows.map(({ name }) => name);
}

/** The first of the wedding's functions on a day outside these, or null when they hold them all. */
export function functionOutside(
  tx: Prisma.TransactionClient,
  projectId: string,
  { dateFrom, dateTo }: { readonly dateFrom: Date; readonly dateTo: Date },
): Promise<{ name: string; functionDate: Date } | null> {
  return tx.weddingFunction.findFirst({
    where: {
      ...STANDING,
      projectId,
      OR: [{ functionDate: { lt: dateFrom } }, { functionDate: { gt: dateTo } }],
    },
    orderBy: [...SOONEST],
    select: { name: true, functionDate: true },
  });
}
