import { z } from "zod";

import { cursorQuery, isoDateTime, money, uuid } from "./common";
import { approvalRecordType, approvalStatus } from "./approvals";
import { weddingProjectStatus } from "./wedding-projects";

/*
 * The team's reports over its weddings (TW-83, permission-matrix §5.16, D-342): how each is coming along, what the
 * families answered, and what they pay. Every report answers with a page of its rows and, beside them, what all the
 * rows come to. What AMPM pays and keeps is in `report-costs`, and vendors and hotels in `report-suppliers`.
 */

const count = z.number().int().nonnegative();
const day = z.iso.date();

/** The weddings a report is about: those still going on, those that are over, or every one. */
export const reportWeddings = z.enum(["current", "finished", "all"]);
export type ReportWeddings = z.infer<typeof reportWeddings>;

const weddingFilters = {
  weddings: reportWeddings.default("current"),
  /** One wedding alone, over or not; the 404 of one that is not there when it is out of the reader's reach. */
  projectId: uuid.optional(),
};
const answerFilters = {
  ...weddingFilters,
  state: z.enum(["all", "waiting", "late", "answered"]).default("all"),
};

/** The rows are cut by the id of the last one read. */
const pages = cursorQuery.extend({ cursor: uuid.optional() });

export const weddingReportFilters = z.object(weddingFilters).strict();
export type WeddingReportFilters = z.infer<typeof weddingReportFilters>;
export const weddingReportQuery = pages.extend(weddingFilters);
export type WeddingReportQuery = z.infer<typeof weddingReportQuery>;

export const answerReportFilters = z.object(answerFilters).strict();
export type AnswerReportFilters = z.infer<typeof answerReportFilters>;
export type AnswerReportState = AnswerReportFilters["state"];
export const answerReportQuery = pages.extend(answerFilters);
export type AnswerReportQuery = z.infer<typeof answerReportQuery>;

/** Rows are held whole while a report is put together, so it stops at these many and says so. */
export const MAX_REPORT_ROWS = 5_000;

/**
 * A page of a report: some of its rows, and what all of them come to.
 *
 * @example
 * export const budgetReport = reportPage(budgetReportRow, budgetReportSummary);
 */
export const reportPage = <Row extends z.ZodType, Summary extends z.ZodType>(
  row: Row,
  summary: Summary,
) =>
  z
    .object({
      summary,
      items: z.array(row),
      nextCursor: uuid.nullable(),
      /** There are more rows than `MAX_REPORT_ROWS`, and the rest are in neither the rows nor the sums. */
      truncated: z.boolean(),
    })
    .strict();

/** A report to keep: a table any spreadsheet opens, with only what its reader may take away (P-10). */
export const reportFile = z
  .object({
    fileName: z.string(),
    csv: z.string(),
    rowCount: count,
    truncated: z.boolean(),
  })
  .strict();
export type ReportFile = z.infer<typeof reportFile>;

const namedWedding = z.object({ id: uuid, name: z.string() }).strict();

/** The wedding a row is about, where the row is a whole wedding. */
export const reportedWedding = z
  .object({
    id: uuid,
    code: z.string(),
    name: z.string(),
    client: z.string(),
    dateFrom: day,
    dateTo: day,
    /** The family has not settled the days yet. */
    datesTentative: z.boolean(),
    status: weddingProjectStatus,
  })
  .strict();
export type ReportedWedding = z.infer<typeof reportedWedding>;

/* ---- How the weddings are coming along ---- */

export const progressReportRow = z
  .object({
    wedding: reportedWedding,
    lead: z.string(),
    /** Its tasks; those that were dropped count nowhere. */
    tasks: z.object({ open: count, late: count, done: count }).strict(),
    /** What the family was asked: what still waits, how much of that is past its day, and what they answered. */
    answers: z.object({ waiting: count, late: count, given: count }).strict(),
    /** What is due next, a task or an answer, today or later; null while nothing is. */
    next: z
      .object({ kind: z.enum(["task", "answer"]), title: z.string(), day })
      .strict()
      .nullable(),
  })
  .strict();
export type ProgressReportRow = z.infer<typeof progressReportRow>;

export const progressReport = reportPage(
  progressReportRow,
  z
    .object({
      weddings: count,
      /** Those with a task or an answer past its day. */
      withLate: count,
      lateTasks: count,
      waitingAnswers: count,
      lateAnswers: count,
    })
    .strict(),
);
export type ProgressReport = z.infer<typeof progressReport>;

/* ---- What the families were asked, and when they answered ---- */

export const answerReportRow = z
  .object({
    /** The approval's own id. */
    id: uuid,
    wedding: namedWedding,
    recordType: approvalRecordType,
    title: z.string(),
    askedAt: isoDateTime,
    askedBy: z.string(),
    answerBy: day,
    status: approvalStatus.exclude(["draft", "superseded"]),
    answeredAt: isoDateTime.nullable(),
    /** Still waiting, and its day has passed. */
    isLate: z.boolean(),
    /** How many days the family took; null while they have not answered. */
    daysTaken: count.nullable(),
  })
  .strict();
export type AnswerReportRow = z.infer<typeof answerReportRow>;

export const answerReport = reportPage(
  answerReportRow,
  // Over every question of these weddings, whichever of them the rows are about.
  z
    .object({
      waiting: count,
      late: count,
      approved: count,
      changesAsked: count,
      declined: count,
      /** Of those answered, how many were by the day AMPM asked for. */
      inTime: count,
      /** How many days a family usually takes: as many took longer as took less. Null before the first answer. */
      usualDays: count.nullable(),
    })
    .strict(),
);
export type AnswerReport = z.infer<typeof answerReport>;

/* ---- What the families pay ---- */

const budgetFigures = {
  planned: money,
  approved: money,
  /** How far the approved amounts are above what was planned for the same lines; below zero is a saving. */
  overPlan: money,
  /** What the family has paid so far, less what was given back. */
  received: money,
  /** What they still owe on payments whose day has passed. */
  late: money,
};

/** Client-facing amounts alone, so Finance, the Super Admin and a wedding's Project Manager read the same. */
export const budgetReportRow = z
  .object({ wedding: reportedWedding, lines: count, approvedLines: count, ...budgetFigures })
  .strict();
export type BudgetReportRow = z.infer<typeof budgetReportRow>;

export const budgetReport = reportPage(
  budgetReportRow,
  z.object({ weddings: count, ...budgetFigures }).strict(),
);
export type BudgetReport = z.infer<typeof budgetReport>;
