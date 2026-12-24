import { randomUUID } from "node:crypto";

import { Injectable, type OnModuleInit } from "@nestjs/common";
import { indiaDate, type WeddingChangeFacts } from "@ampm/core";

import { requestContext, type RequestContext } from "../../common/request-context.js";
import { PrismaService } from "../../db/prisma.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { JobQueue } from "../../jobs/job-queue.js";
import type { Principal } from "../../policy/principal.types.js";
import { factsOf, LargeChanges, reviewChangeJob } from "../changes/large-changes.service.js";
import { WeddingChangesRepository, type ChangeRow } from "../changes/wedding-changes.repository.js";
import { WeddingRecords } from "../projects/wedding-records.service.js";
import { ReviewTasks, type ReviewRow } from "../tasks/review-tasks.service.js";
import { withEarlier } from "./folded-change.js";
import { peopleTouched } from "./people-touched.js";
import { reviewWords } from "./review-words.js";
import { TouchedWorkFinder } from "./touched-work.service.js";

const SYSTEM_PRINCIPAL: Principal = { type: "system", name: "wedding-changes" };

/** One change whose tasks are being given out, and the transaction it is done in. */
interface GivingOut {
  readonly change: ChangeRow;
  readonly tx: Prisma.TransactionClient;
}

/**
 * Gives out a large change of a wedding (AC-25.2, AC-29.2, D-327): one task for each person it touches, a step
 * for each thing of theirs, for them to look at again within `weddings.large_changes.reviewDays`. A second
 * change of the same thing takes the place of one nobody has begun to look at, and one that is put back before
 * anybody has leaves nothing to do. A change is claimed first, so a second run never gives it out twice.
 */
@Injectable()
export class ChangeReviews implements OnModuleInit {
  constructor(
    private readonly jobs: JobQueue,
    private readonly prisma: PrismaService,
    private readonly records: WeddingRecords,
    private readonly noted: WeddingChangesRepository,
    private readonly changes: LargeChanges,
    private readonly finder: TouchedWorkFinder,
    private readonly tasks: ReviewTasks,
  ) {}

  onModuleInit(): void {
    this.jobs.register(reviewChangeJob, ({ changeId }) => this.giveOut(changeId));
  }

  /** Gives one out, in the System's name; does nothing when somebody was first. */
  async giveOut(changeId: string): Promise<void> {
    const given = await requestContext.run(systemContext(), () =>
      this.prisma.$transaction((tx) => this.giveOutIn(changeId, tx)),
    );
    if (given) await this.tasks.tell(given.rows, given.changedByUserId);
  }

  private async giveOutIn(
    changeId: string,
    tx: Prisma.TransactionClient,
  ): Promise<{ readonly rows: ReviewRow[]; readonly changedByUserId: string } | null> {
    const projectId = await this.noted.weddingOf(changeId, tx);
    if (projectId === null) return null;
    const { status } = await this.records.lock(projectId, tx);
    const change = await this.noted.claim(changeId, tx);
    if (!change) return null;
    const facts = status === "closed" ? null : await this.folded({ change, tx });
    if (facts === null) {
      await this.noted.withdraw([changeId], tx);
      return null;
    }
    await this.noted.givenOut(changeId, facts, tx);
    const rows = await this.write({ change, tx }, facts);
    return { rows, changedByUserId: change.changedByUserId };
  }

  /** What it comes to with the earlier ones of the same thing nobody had begun to look at; null for nothing. */
  private async folded({ change, tx }: GivingOut): Promise<WeddingChangeFacts | null> {
    const facts = factsOf(change);
    if (facts.kind === "client_request") return facts;
    const earlier = await this.noted.sameBefore(change, tx);
    const unseen = await this.tasks.callOff(
      earlier.map(({ id }) => id),
      tx,
    );
    const replaced = earlier.filter(({ id }) => unseen.has(id));
    await this.noted.withdraw([...unseen], tx);
    const [first] = replaced;
    return first ? withEarlier(facts, factsOf(first)) : facts;
  }

  private async write({ change, tx }: GivingOut, facts: WeddingChangeFacts): Promise<ReviewRow[]> {
    const { id: changeId, projectId, functionId, changedByUserId } = change;
    const work = await this.finder.of(projectId, facts, tx);
    const [team, openers, { reviewDays }] = await Promise.all([
      this.records.teamsOf([projectId]),
      this.tasks.openers(projectId, [...new Set(work.flatMap(({ ownerId }) => ownerId ?? []))]),
      this.changes.limits(),
    ]);
    const leadId = team.find(({ isLead }) => isLead)?.id;
    if (leadId === undefined) return [];
    const dueDate = indiaDate(new Date(), reviewDays);
    const rows: ReviewRow[] = [];
    for (const { userId, steps } of peopleTouched(work, { leadId, openers, changedByUserId })) {
      const words = reviewWords(facts);
      const review = { projectId, functionId, changeId, ownerUserId: userId, dueDate, steps };
      rows.push(await this.tasks.give({ ...review, ...words }, tx));
    }
    return rows;
  }
}

function systemContext(): RequestContext {
  return { requestId: randomUUID(), ip: null, principal: SYSTEM_PRINCIPAL, access: null };
}
