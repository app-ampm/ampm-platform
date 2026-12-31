import type { PrismaService } from "../db/prisma.service.js";
import type { Prisma } from "../generated/prisma/client.js";

/**
 * Does one run of a scheduled job and writes it down on `job_runs`: that it began, and how it ended, with what `work`
 * answers. A run that fails is written down as such and fails still.
 *
 * @example
 * await recordedRun(prisma, tidyJob.name, now, async () => ({ removed: await removeOld(now) }));
 */
export async function recordedRun<T extends Prisma.InputJsonObject>(
  prisma: PrismaService,
  jobName: string,
  now: Date,
  work: () => Promise<T>,
): Promise<T> {
  const idempotencyKey = `${jobName}.${now.toISOString()}`;
  const { id } = await prisma.jobRun.create({
    data: { jobName, idempotencyKey, startedAt: new Date() },
    select: { id: true },
  });
  const end = (data: Prisma.JobRunUpdateInput) =>
    prisma.jobRun.update({ where: { id }, data: { ...data, finishedAt: new Date() } });
  let answer: T;
  try {
    answer = await work();
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).slice(0, 1024);
    // Of the two, the work's own failure is the one to pass on.
    await end({ status: "failed", error: message }).catch(() => undefined);
    throw error;
  }
  await end({ status: "succeeded", detailJson: answer });
  return answer;
}
