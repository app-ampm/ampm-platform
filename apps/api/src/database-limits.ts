import { PrismaService } from "./db/prisma.service.js";
import { loadEnv } from "./env.js";

/*
 * Reads back, from the database itself, the limits that a connection of this process has (db/database-pool.ts, D-455):
 *
 *   docker exec <the api's or the worker's container> node dist/database-limits.js
 *   -> application_name=ampm-api statement_timeout=15s lock_timeout=4s idle_in_transaction_session_timeout=1min
 */
const prisma = new PrismaService(loadEnv());
try {
  const settings = await prisma.$queryRaw<{ name: string; value: string }[]>`
    SELECT name, current_setting(name) AS value FROM unnest(ARRAY[
      'application_name', 'statement_timeout', 'lock_timeout', 'idle_in_transaction_session_timeout'
    ]) AS name`;
  process.stdout.write(`${settings.map(({ name, value }) => `${name}=${value}`).join(" ")}\n`);
} finally {
  await prisma.$disconnect();
}
