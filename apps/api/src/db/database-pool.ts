import type { PrismaPg } from "@prisma/adapter-pg";

import type { Env } from "../env.js";

type PoolSettings = Extract<ConstructorParameters<typeof PrismaPg>[0], { max?: number }>;

/**
 * How many connections one process may hold. The API and the worker have a pool each, out of the hundred the database
 * takes (`max_connections`), so a second copy of either still fits.
 */
const CONNECTIONS = 20;
/** How long to wait for a free one, or for the database to answer the door. */
const CONNECT_MS = 10_000;
/** A transaction that does nothing for so long has been left open: the database ends it, and its locks go. */
const IDLE_IN_TRANSACTION_MS = 60_000;

/** One statement, and one wait for a row that somebody else holds. */
interface StatementLimits {
  readonly statementMs: number;
  readonly lockMs: number;
}

/**
 * Somebody waits for the answer. A transaction has five seconds unless it asks for more, so the wait for a row ends before
 * that: its connection is free again, and the person hears what it was.
 */
const API: StatementLimits = { statementMs: 15_000, lockMs: 4_000 };
/** Nobody waits for a job, and it is tried again: a night's cleaning may take its time. */
const WORKER: StatementLimits = { statementMs: 120_000, lockMs: 15_000 };

/**
 * The database pool of this process, with a limit on everything it may wait for (D-455). The database enforces them itself,
 * so a statement that ran too long is really over and doesn't go on behind a request that has long been answered.
 *
 * @example
 * new PrismaPg(databasePool(env));
 */
export function databasePool(env: Pick<Env, "DATABASE_URL" | "JOB_WORKER">): PoolSettings {
  const { statementMs, lockMs } = env.JOB_WORKER ? WORKER : API;
  return {
    connectionString: env.DATABASE_URL,
    application_name: env.JOB_WORKER ? "ampm-worker" : "ampm-api",
    max: CONNECTIONS,
    connectionTimeoutMillis: CONNECT_MS,
    statement_timeout: statementMs,
    lock_timeout: lockMs,
    idle_in_transaction_session_timeout: IDLE_IN_TRANSACTION_MS,
  };
}
