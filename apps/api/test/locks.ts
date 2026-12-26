import type { PrismaService } from "../src/db/prisma.service.js";

/**
 * Waits until another backend is blocked behind `pid`'s locks; throws if none is within five seconds. A race is then held
 * open by a transaction of the test's own, and doesn't hang on who was faster.
 *
 * @example
 * await prisma.$transaction(async (tx) => {
 *   const [backend] = await tx.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid()::int AS pid`;
 *   // … lock the row, send the request that wants it too …
 *   await blockedBehind(prisma, backend?.pid ?? -1);
 * });
 */
export async function blockedBehind(prisma: PrismaService, pid: number): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const [row] = await prisma.$queryRaw<{ waiting: number }[]>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE ${pid}::int = ANY(pg_blocking_pids(pid))`;
    if ((row?.waiting ?? 0) > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  throw new Error("nothing waited for the change under way");
}
