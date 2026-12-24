import { errors, weddingCode } from "@ampm/core";

import type { Prisma } from "../../generated/prisma/client.js";

/**
 * Draws a new wedding's code (AC-06.1): AMPM, the year of `createdAt` in UTC and the next number of the
 * sequence `wedding_project_code_seq`. Drawing inside the transaction that creates the wedding is safe: a
 * sequence never hands out a number twice, though a rolled-back transaction leaves a gap.
 *
 * @example
 * const code = await nextWeddingCode(tx, now); // "AMPM-2026-014"
 */
export async function nextWeddingCode(
  client: Pick<Prisma.TransactionClient, "$queryRaw">,
  createdAt: Date,
): Promise<string> {
  const rows = await client.$queryRaw<{ value: bigint }[]>`
    SELECT nextval('wedding_project_code_seq') AS value`;
  const value = rows[0]?.value;
  if (value === undefined) throw errors.internal("The wedding code sequence answered nothing");
  return weddingCode(createdAt.getUTCFullYear(), Number(value));
}
