import { z } from "zod";

import { isoDateTime, uuid } from "./common";
import { reportPage } from "./reports";
import { functionReadiness } from "./wedding-functions";

/*
 * How AMPM's functions are prepared and run (TW-83, permission-matrix §5.16 "Function schedules, run-of-show, production
 * readiness", AC-30.1, D-430): counts of checks and cues, never what one of them says.
 */

const count = z.number().int().nonnegative();

export const functionReportRow = z
  .object({
    id: uuid,
    wedding: z.object({ id: uuid, name: z.string() }).strict(),
    name: z.string(),
    date: z.iso.date(),
    startTime: z.string().nullable(),
    endTime: z.string().nullable(),
    readiness: functionReadiness,
    /** Its required checks: how many there are, how many hold nothing up any more, and how many are stuck. */
    checks: z.object({ total: count, met: count, stuck: count }).strict(),
    /** Its cues, and how many of them are over: done, or skipped. */
    cues: z.object({ total: count, done: count, skipped: count }).strict(),
    /** What the crew holds; null while nothing was sent. */
    sent: z
      .object({
        version: z.number().int().positive(),
        at: isoDateTime,
        /** The sheet says something else since, and the function has not begun. */
        isBehind: z.boolean(),
      })
      .strict()
      .nullable(),
    /** How many minutes after its time it began, 0 for in time; null until then, or while it had no time. */
    minutesLate: count.nullable(),
  })
  .strict();
export type FunctionReportRow = z.infer<typeof functionReportRow>;

export const functionReport = reportPage(
  functionReportRow,
  z
    .object({
      functions: count,
      /** Those that have not begun, and how many of them are ready, are stuck, or have a crew without the last sheet. */
      toCome: count,
      ready: count,
      stuck: count,
      unsent: count,
      /** Those that have begun, and how many of them later than planned. */
      begun: count,
      late: count,
    })
    .strict(),
);
export type FunctionReport = z.infer<typeof functionReport>;
