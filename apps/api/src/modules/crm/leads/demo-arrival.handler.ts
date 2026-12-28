import { Injectable, type OnModuleInit } from "@nestjs/common";
import { uuid } from "@ampm/core";
import { z } from "zod";

import { PrismaService } from "../../../db/prisma.service.js";
import { demoArrived } from "../../../identity/demo-arrived.event.js";
import { EventBus } from "../../../jobs/event-bus.js";
import { JobQueue } from "../../../jobs/job-queue.js";
import { defineJob } from "../../../jobs/job.types.js";
import { DemoAccountsRepository } from "../accounts/demo-accounts.repository.js";
import { DemoOpener } from "./demo-opener.js";
import { LeadsRepository } from "./leads.repository.js";

export const demoArrivedJob = defineJob("crm.demo_arrived", z.object({ demoUserId: uuid }));

/**
 * A prospect who signs in to their demo has seen it (D-442): their lead moves from `demo_offered` to `demo_accessed`, so
 * that Sales can tell who looked from who never did. A second sign-in changes nothing.
 */
@Injectable()
export class DemoArrivalHandler implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly bus: EventBus,
    private readonly prisma: PrismaService,
    private readonly demoAccounts: DemoAccountsRepository,
    private readonly leads: LeadsRepository,
    private readonly opener: DemoOpener,
  ) {}

  onModuleInit(): void {
    this.jobs.register(demoArrivedJob, ({ demoUserId }) => this.arrived(demoUserId));
    this.bus.on(demoArrived, (payload) => this.jobs.enqueue(demoArrivedJob, payload));
  }

  private async arrived(demoUserId: string): Promise<void> {
    const account = await this.demoAccounts.findOpenForDemoUser(demoUserId);
    if (!account) return;
    await this.prisma.$transaction(async (tx) => {
      const lead = await this.leads.findById(account.leadId, tx);
      if (lead) await this.opener.markAccessed(lead, demoUserId, tx);
    });
  }
}
