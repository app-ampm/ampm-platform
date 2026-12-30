import {
  Inject,
  Injectable,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from "@nestjs/common";

import {
  JOB_DRIVER,
  type EnqueueOptions,
  type JobDeadLetterHandler,
  type JobDefinition,
  type JobDriver,
  type JobHandler,
  type JobsDepth,
  type JobsHealth,
  type KeptFailure,
} from "./job.types.js";

/**
 * The typed job API the rest of the app uses. `register` wires a handler to a job (called at
 * start-up by the module that owns the job); `enqueue` validates the payload against the job's
 * schema (contract-first) and hands it to the driver, which de-duplicates, retries and dead-letters.
 *
 * @example
 * this.jobs.register(sendNotification, (payload) => this.send(payload));
 * await this.jobs.enqueue(sendNotification, { notificationId }, { idempotencyKey: notificationId });
 */
@Injectable()
export class JobQueue implements OnApplicationBootstrap, OnApplicationShutdown {
  constructor(@Inject(JOB_DRIVER) private readonly driver: JobDriver) {}

  /**
   * Wires a handler to a job. An optional `onDeadLetter` runs once after every attempt has failed, to
   * release what the queued state held (the send handler clears the invite token and marks the row
   * `failed`); the payload is re-validated on both paths, since it came back through the driver.
   */
  register<T>(
    job: JobDefinition<T>,
    handler: JobHandler<T>,
    onDeadLetter?: JobDeadLetterHandler<T>,
  ): void {
    this.driver.register(
      job.name,
      job.policy,
      async (payload) => {
        // Re-validate on the consumer side: the payload came back through the driver (JSON on Redis).
        await handler(job.schema.parse(payload));
      },
      onDeadLetter
        ? async (payload) => {
            await onDeadLetter(job.schema.parse(payload));
          }
        : undefined,
    );
  }

  async enqueue<T>(job: JobDefinition<T>, payload: T, options: EnqueueOptions = {}): Promise<void> {
    await this.driver.enqueue(job.name, job.schema.parse(payload), options);
  }

  /**
   * Enqueues a job again if the queue has lost it, for a sweep over records whose job should still come; answers whether
   * it had. Asked twice, or while the job is on its way, it changes nothing.
   *
   * @example
   * await this.jobs.enqueueIfLost(sendNotification, { notificationId }, notificationId); // false: it still waits
   */
  async enqueueIfLost<T>(
    job: JobDefinition<T>,
    payload: T,
    idempotencyKey: string,
  ): Promise<boolean> {
    return this.driver.enqueueIfLost(job.name, job.schema.parse(payload), idempotencyKey);
  }

  /** Schedules a job to run on a cron pattern; the worker process runs it (no-op without Redis). */
  async scheduleRepeatable<T>(
    job: JobDefinition<T>,
    cronPattern: string,
    payload: T,
  ): Promise<void> {
    await this.driver.scheduleRepeatable(job.name, cronPattern, job.schema.parse(payload));
  }

  /** What the queue kept of the jobs that failed for good; null while it does not answer (D-452). */
  failures(): Promise<readonly KeptFailure[] | null> {
    return this.driver.failures();
  }

  /** How much work waits and runs, for the metrics; null while nothing can say (D-471). */
  depth(): Promise<JobsDepth | null> {
    return this.driver.depth();
  }

  /** How the job store and the worker stand; null where jobs run in this process (D-454). */
  health(): Promise<JobsHealth | null> {
    return this.driver.health();
  }

  /**
   * Lets the workers take jobs, in the worker process and in any other that runs them. Nest calls this after the
   * `onModuleInit` of every module, where they register their jobs and what they have to say about another module's
   * (a send gate, a follower), so a job that waited over a restart never runs without them (D-441).
   */
  onApplicationBootstrap(): void {
    this.driver.start();
  }

  /**
   * Closes the driver on SIGTERM: the BullMQ workers finish their active jobs and take no new ones, then
   * the queues and the Redis connection close. It runs after the HTTP server has drained (Nest's last
   * shutdown phase), so a request still in flight can enqueue, and before the database disconnects
   * (DbModule is registered before JobsModule, and this phase runs in reverse order), so a job finishing
   * here still has Prisma.
   */
  async onApplicationShutdown(): Promise<void> {
    await this.driver.close();
  }
}
