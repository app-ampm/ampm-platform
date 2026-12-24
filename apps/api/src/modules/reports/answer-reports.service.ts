import { Injectable } from "@nestjs/common";
import {
  hasDayPassed,
  indiaDay,
  type AnswerReport,
  type AnswerReportFilters,
  type AnswerReportQuery,
  type AnswerReportRow,
  type AnswerReportState,
  type ReportFile,
} from "@ampm/core";

import type { Access } from "../../common/request-context.js";
import { isoDay } from "../../db/stored-times.js";
import type { Principal } from "../../policy/principal.types.js";
import { AnswerStandings, type AskedQuestion } from "../approvals/answer-standings.service.js";
import type { ReportWeddingRow } from "../projects/wedding-lists.repository.js";
import { internal, inWords, open, yesOrNo, type ReportColumn } from "./report-cells.js";
import { ReportExports } from "./report-exports.service.js";
import {
  capped,
  countWhere,
  pageOf,
  ROWS_AND_ONE,
  usual,
  type WholeReport,
} from "./report-rows.js";
import { isInHand, ReportWeddings } from "./report-weddings.service.js";

const DAY_MS = 86_400_000;

const COLUMNS: readonly ReportColumn<AnswerReportRow>[] = [
  open("Wedding", ({ wedding }) => wedding.name),
  open("What was asked", ({ title }) => title),
  open("Kind", ({ recordType }) => inWords(recordType)),
  open("Asked on", ({ askedAt }) => indiaDay(new Date(askedAt))),
  open("Asked by", ({ askedBy }) => askedBy),
  open("Answer by", ({ answerBy }) => answerBy),
  open("Status", ({ status }) => inWords(status)),
  open("Answered on", ({ answeredAt }) => (answeredAt ? indiaDay(new Date(answeredAt)) : "")),
  internal("Days taken", ({ daysTaken }) => (daysTaken === null ? "" : String(daysTaken))),
  internal("Late", ({ isLate }) => yesOrNo(isLate)),
];

/** What the families were asked, and when they answered (TW-83, §5.16, the approval tracker, D-342). */
@Injectable()
export class AnswerReports {
  constructor(
    private readonly weddings: ReportWeddings,
    private readonly answers: AnswerStandings,
    private readonly exports: ReportExports,
  ) {}

  async page(
    principal: Principal,
    access: Access,
    query: AnswerReportQuery,
  ): Promise<AnswerReport> {
    return pageOf(await this.whole(principal, access, query), ({ id }) => id, query);
  }

  async file(
    principal: Principal,
    access: Access,
    filters: AnswerReportFilters,
  ): Promise<ReportFile> {
    const report = await this.whole(principal, access, filters);
    return this.exports.take(principal, { report: "answers", filters, columns: COLUMNS }, report);
  }

  /** The rows of the state asked for; the sums are over every question, so that one can choose by them. */
  private async whole(
    principal: Principal,
    access: Access,
    filters: AnswerReportFilters,
  ): Promise<WholeReport<AnswerReportRow, AnswerReport["summary"]>> {
    const taken = await this.weddings.take(principal, access, filters);
    const asked = capped(await this.answers.asked(taken.ids, ROWS_AND_ONE));
    const weddings = new Map(taken.weddings.map((wedding) => [wedding.id, wedding]));
    const now = new Date();
    const rows = asked.rows.flatMap((question) => {
      const wedding = weddings.get(question.projectId);
      return wedding ? rowsOf(question, wedding, now) : [];
    });
    return {
      rows: rows.filter((row) => isIn(row, filters.state)),
      summary: sumsOf(rows),
      truncated: taken.truncated || asked.truncated,
    };
  }
}

function isIn({ status, isLate }: AnswerReportRow, state: AnswerReportState): boolean {
  if (state === "all") return true;
  if (state === "late") return isLate;
  return (status === "submitted") === (state === "waiting");
}

/** One question as its row, or none for one that was never sent or that a newer one replaced. */
function rowsOf(question: AskedQuestion, wedding: ReportWeddingRow, now: Date): AnswerReportRow[] {
  const { id, recordType, title, requestedAt, requestedBy, status, decidedAt } = question;
  if (status === "draft" || status === "superseded") return [];
  const answerBy = isoDay(question.answerBy);
  const isWaiting = status === "submitted";
  const answeredAt = isWaiting ? null : decidedAt;
  return [
    {
      id,
      wedding: { id: wedding.id, name: wedding.name },
      recordType,
      title,
      askedAt: requestedAt.toISOString(),
      askedBy: requestedBy.name,
      answerBy,
      status,
      answeredAt: answeredAt?.toISOString() ?? null,
      isLate: isWaiting && isInHand(wedding) && hasDayPassed(answerBy, now),
      daysTaken: answeredAt && daysBetween(requestedAt, answeredAt),
    },
  ];
}

/** From one day to another by India's calendar: 0 for an answer on the same day. */
const daysBetween = (from: Date, to: Date): number =>
  Math.max(0, Math.round((Date.parse(indiaDay(to)) - Date.parse(indiaDay(from))) / DAY_MS));

const isInTime = ({ answeredAt, answerBy }: AnswerReportRow): boolean =>
  answeredAt !== null && indiaDay(new Date(answeredAt)) <= answerBy;

function sumsOf(rows: readonly AnswerReportRow[]): AnswerReport["summary"] {
  const inStatus = (status: AnswerReportRow["status"]) =>
    countWhere(rows, (row) => row.status === status);
  return {
    waiting: inStatus("submitted"),
    late: countWhere(rows, ({ isLate }) => isLate),
    approved: inStatus("approved"),
    changesAsked: inStatus("revision_requested"),
    declined: inStatus("rejected"),
    inTime: countWhere(rows, isInTime),
    usualDays: usual(rows.flatMap(({ daysTaken }) => daysTaken ?? [])),
  };
}
