import { errors, type AppError } from "@ampm/core";

/** Which limit of `databasePool` (or of a transaction) ran out. */
export type DatabaseLimit = "lock" | "statement" | "connection" | "transaction";

export interface DatabaseRefusal {
  readonly limit: DatabaseLimit;
  readonly answer: AppError;
}

/** What PostgreSQL says, by its code, when it gives up on a statement. */
const BY_POSTGRES: Readonly<Record<string, DatabaseLimit>> = {
  "55P03": "lock",
  // Two changes that waited for each other: PostgreSQL ends one of them, which finds the way free a moment later.
  "40P01": "lock",
  "57014": "statement",
};
/** Prisma's own: the transaction ran out of time, or never got to begin. */
const TRANSACTION_TIMEOUT = "P2028";
/** What the pool (pg-pool) throws, as plain words, when no connection came free in time. */
const POOL_TIMEOUT = "timeout exceeded when trying to connect";

const RETRY_AFTER_SECONDS = 5;
const HELD = "Somebody else is changing this right now. Try again in a moment.";
const BUSY = "AMPM is very busy right now. Try again in a moment.";

/**
 * The answer to a request that a limit of the database stopped (D-455): 503, and when to try again. Nothing of what it
 * was changing was kept. Undefined for every other failure.
 *
 * @example
 * databaseRefusal(error)?.answer ?? errors.internal();
 */
export function databaseRefusal(failure: unknown): DatabaseRefusal | undefined {
  const limit = limitOf(failure);
  if (limit === undefined) return undefined;
  return { limit, answer: errors.unavailable(limit === "lock" ? HELD : BUSY, RETRY_AFTER_SECONDS) };
}

function limitOf(failure: unknown): DatabaseLimit | undefined {
  if (!(failure instanceof Error)) return undefined;
  if (failure.message === POOL_TIMEOUT) return "connection";
  if (read(failure, "code") === TRANSACTION_TIMEOUT) return "transaction";
  const cause = read(read(read(failure, "meta"), "driverAdapterError"), "cause");
  const code = read(cause, "originalCode");
  return typeof code === "string" ? BY_POSTGRES[code] : undefined;
}

function read(value: unknown, key: string): unknown {
  return typeof value === "object" && value !== null
    ? (value as Readonly<Record<string, unknown>>)[key]
    : undefined;
}
