import { Injectable } from "@nestjs/common";
import type {
  ProgressReport,
  ProgressReportRow,
  ReportFile,
  WeddingReportFilters,
  WeddingReportQuery,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import type { Principal } from "../../policy/principal.types.js";
import {
  AnswerStandings,
  NO_ANSWERS,
  type AnswerStanding,
} from "../approvals/answer-standings.service.js";
import type { ReportWeddingRow } from "../projects/wedding-lists.repository.js";
import { NO_TASKS, TaskStandings, type TaskStanding } from "../tasks/task-standings.service.js";
import { internal, open, weddingColumns, type ReportColumn } from "./report-cells.js";
import { ReportExports } from "./report-exports.service.js";
import { countWhere, pageOf, total, type WholeReport } from "./report-rows.js";
import { isInHand, ReportWeddings, toReportedWedding } from "./report-weddings.service.js";

const COLUMNS: readonly ReportColumn<ProgressReportRow>[] = [
  ...weddingColumns<ProgressReportRow>(),
  open("Run by", ({ lead }) => lead),
  internal("Tasks open", ({ tasks }) => String(tasks.open)),
  internal("Tasks late", ({ tasks }) => String(tasks.late)),
  internal("Tasks done", ({ tasks }) => String(tasks.done)),
  internal("Questions waiting", ({ answers }) => String(answers.waiting)),
  internal("Questions late", ({ answers }) => String(answers.late)),
  internal("Questions answered", ({ answers }) => String(answers.given)),
  internal("Next due", ({ next }) => next?.day ?? ""),
  internal("What is due", ({ next }) => next?.title ?? ""),
];

/** How each wedding is coming along (TW-83, §5.16 "Wedding progress, deadlines, approval tracker", D-342). */
@Injectable()
export class ProgressReports {
  constructor(
    private readonly weddings: ReportWeddings,
    private readonly tasks: TaskStandings,
    private readonly answers: AnswerStandings,
    private readonly exports: ReportExports,
  ) {}

  async page(
    principal: Principal,
    access: Access,
    query: WeddingReportQuery,
  ): Promise<ProgressReport> {
    return pageOf(await this.whole(principal, access, query), ({ wedding }) => wedding.id, query);
  }

  async file(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<ReportFile> {
    const report = await this.whole(principal, access, filters);
    return this.exports.take(principal, { report: "weddings", filters, columns: COLUMNS }, report);
  }

  private async whole(
    principal: Principal,
    access: Access,
    filters: WeddingReportFilters,
  ): Promise<WholeReport<ProgressReportRow, ProgressReport["summary"]>> {
    const { weddings, ids, truncated } = await this.weddings.take(principal, access, filters);
    const now = new Date();
    const [tasks, answers] = await Promise.all([
      this.tasks.on(ids, now),
      this.answers.on(ids, now),
    ]);
    const rows = weddings.map((wedding) =>
      rowOf(wedding, tasks.get(wedding.id) ?? NO_TASKS, answers.get(wedding.id) ?? NO_ANSWERS),
    );
    const summary = {
      weddings: rows.length,
      withLate: countWhere(rows, (row) => row.tasks.late + row.answers.late > 0),
      lateTasks: total(rows, (row) => row.tasks.late),
      waitingAnswers: total(rows, (row) => row.answers.waiting),
      lateAnswers: total(rows, (row) => row.answers.late),
    };
    return { rows, summary, truncated };
  }
}

/** Nothing is late, or due next, on a wedding that is on hold or over. */
function rowOf(
  wedding: ReportWeddingRow,
  { next: task, ...tasks }: TaskStanding,
  { next: answer, ...answers }: AnswerStanding,
): ProgressReportRow {
  const row = { wedding: toReportedWedding(wedding), lead: wedding.projectLead.name };
  if (!isInHand(wedding)) {
    return { ...row, tasks: { ...tasks, late: 0 }, answers: { ...answers, late: 0 }, next: null };
  }
  const isTaskFirst = task !== null && (answer === null || task.day <= answer.day);
  const next = isTaskFirst
    ? { kind: "task" as const, ...task }
    : answer && { kind: "answer" as const, ...answer };
  return { ...row, tasks, answers, next };
}
