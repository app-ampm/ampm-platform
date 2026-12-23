import { errors } from "@ampm/core";

import { Prisma } from "../generated/prisma/client.js";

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

/** The function a record of the wedding is for (a task, a family's request), by name. */
export const NAMED_FUNCTION = {
  select: { id: true, name: true, deletedAt: true, functionType: { select: { typeKey: true } } },
} as const satisfies Prisma.WeddingFunctionDefaultArgs;

type FunctionNameRow = Prisma.WeddingFunctionGetPayload<typeof NAMED_FUNCTION>;

/** A function that was taken off the wedding is named no more. */
export function functionNamed(
  row: FunctionNameRow | null,
): { id: string; name: string; typeKey: string } | null {
  if (!row || row.deletedAt !== null) return null;
  const { id, name, functionType } = row;
  return { id, name, typeKey: functionType.typeKey };
}

/**
 * Runs a write whose foreign key ties a function to its wedding, and says a function of another wedding on
 * its own field.
 *
 * @example
 * await withItsFunction(this.prisma.$transaction(async (tx) => this.tasks.create(data, actorId, tx)));
 */
export async function withItsFunction<T>(write: Promise<T>): Promise<T> {
  try {
    return await write;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      throw errors.validation([
        { path: "functionId", message: "Choose one of this wedding's functions" },
      ]);
    }
    throw error;
  }
}
