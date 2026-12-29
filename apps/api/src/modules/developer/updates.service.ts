import { Inject, Injectable } from "@nestjs/common";
import {
  errors,
  HELPER_SILENT_MS,
  JOB_LAPSES_MS,
  serverReport,
  updateRefusal,
  type ServerReport,
  type StartUpdateJob,
  type UpdatesBoard,
} from "@ampm/core";

import { PrismaService } from "../../db/prisma.service.js";
import { ENV, type Env } from "../../env.js";
import { AuditService } from "../../policy/audit.service.js";
import type { Principal } from "../../policy/principal.types.js";
import { CodeAgain } from "../auth/code-again.service.js";
import { DeveloperNotices } from "./developer-notices.js";
import { superAdminOnly } from "./super-admin-only.js";
import { REFUSAL_SAYS } from "./update-refusals.js";
import { UpdatesRepository, type NewUpdateJob } from "./updates.repository.js";
import { toUpdateJob } from "./updates.view.js";

const isOpen = ({ status }: { status: string }) => status === "waiting" || status === "running";

/** The version a job is about: the newest for a release, the kept one for going back, the live one for the phones. */
function commitFor(body: StartUpdateJob, report: ServerReport): string | null {
  if (body.kind === "release") return report.latest?.commit ?? null;
  if (body.kind === "roll_back") return report.previous?.commit ?? null;
  return report.server?.commit ?? null;
}

/**
 * What runs and what is new, and the four things a Super Admin may ask of the server's helper (D-437): put the latest
 * version live, go back to the one before, send the phones an update, or make a new app. Each asks for the authenticator
 * code: an open laptop alone must not change what everybody runs. The API starts nothing itself. It writes the wish down,
 * once nothing speaks against it, and the helper on the server takes it from there.
 */
@Injectable()
export class UpdatesService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly prisma: PrismaService,
    private readonly repo: UpdatesRepository,
    private readonly codeAgain: CodeAgain,
    private readonly audit: AuditService,
    private readonly notices: DeveloperNotices,
  ) {}

  async board(principal: Principal, now: Date = new Date()): Promise<UpdatesBoard> {
    superAdminOnly(principal);
    await this.repo.lapse(new Date(now.getTime() - JOB_LAPSES_MS), now);
    const [row, jobs] = await Promise.all([this.repo.report(), this.repo.jobs()]);
    // A report of another version of the helper is one that can't be read: nothing is guessed from it.
    const report = serverReport.safeParse(row?.reportJson);
    const current = jobs.find(isOpen);
    return {
      helperSeenAt: row?.seenAt?.toISOString() ?? null,
      isHelperHere: row?.seenAt ? now.getTime() - row.seenAt.getTime() < HELPER_SILENT_MS : false,
      report: report.success ? report.data : null,
      reportedAt: row?.reportedAt?.toISOString() ?? null,
      current: current ? toUpdateJob(current) : null,
      history: jobs.filter((job) => !isOpen(job)).map(toUpdateJob),
      asksForCode: this.codeAgain.isAsked(),
    };
  }

  /** Has the helper look again now; its answer is on the board a few seconds later. */
  async look(principal: Principal, now: Date = new Date()): Promise<UpdatesBoard> {
    superAdminOnly(principal);
    await this.repo.askForReport(now);
    return this.board(principal, now);
  }

  async start(body: StartUpdateJob, principal: Principal): Promise<UpdatesBoard> {
    const { userId } = superAdminOnly(principal);
    const step = await this.codeAgain.match(userId, body.code);
    const commit = this.allowed(body, await this.board(principal));
    // Used up only now, so that a job that can't start leaves the code good.
    await this.codeAgain.spend(userId, step);
    const jobId = await this.ask({
      kind: body.kind,
      commit,
      message: body.kind === "app_update" ? body.message : null,
      platform: body.kind === "app_build" ? body.platform : null,
      requestedBy: userId,
    });
    await this.notices.updateStarted(jobId, userId);
    return this.board(principal);
  }

  /** The version the job is for, once nothing speaks against it. */
  private allowed(body: StartUpdateJob, board: UpdatesBoard): string {
    const refusal = updateRefusal(body.kind, board);
    if (refusal) throw errors.conflict(REFUSAL_SAYS[refusal]);
    const commit = board.report ? commitFor(body, board.report) : null;
    if (!commit) throw errors.conflict(REFUSAL_SAYS.not_known);
    if (body.kind === "release" && body.commit !== commit) {
      throw errors.conflict(REFUSAL_SAYS.not_latest);
    }
    const isForPhones = body.kind === "app_update" || body.kind === "app_build";
    if (isForPhones && !this.env.EXPO_ACCESS_TOKEN) {
      throw errors.conflict("Paste the key of Expo first, under Keys");
    }
    return commit;
  }

  private ask(job: NewUpdateJob): Promise<string> {
    return this.prisma.$transaction(async (tx) => {
      const made = await this.repo.ask(job, tx);
      if (!made) throw errors.conflict(REFUSAL_SAYS.busy);
      const { requestedBy: _by, ...after } = job;
      const of = { entityType: "update_job", entityId: made.id } as const;
      await this.audit.record({ action: "create", ...of, after, maskImages: false }, tx);
      return made.id;
    });
  }
}
