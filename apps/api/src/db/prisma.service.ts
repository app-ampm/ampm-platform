import { Inject, Injectable, type OnApplicationShutdown, type OnModuleInit } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";

import { ENV, type Env } from "../env.js";
import { PrismaClient } from "../generated/prisma/client.js";
import { databasePool } from "./database-pool.js";

/** One Prisma client per process, on the pg driver adapter (Prisma 7), with the limits of `databasePool`. */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnApplicationShutdown {
  constructor(@Inject(ENV) env: Env) {
    super({ adapter: new PrismaPg(databasePool(env)) });
  }

  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  /**
   * Disconnects in Nest's last shutdown phase, after the HTTP server has drained and the job workers
   * have finished (JobQueue), so neither a request in flight nor an active job loses the database.
   */
  async onApplicationShutdown(): Promise<void> {
    await this.$disconnect();
  }

  /** `SELECT 1` within a time limit, for the health check. */
  async ping(timeoutMs = 1000): Promise<boolean> {
    try {
      await Promise.race([
        this.$queryRaw`SELECT 1`,
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error("database ping timed out")), timeoutMs),
        ),
      ]);
      return true;
    } catch {
      return false;
    }
  }
}
