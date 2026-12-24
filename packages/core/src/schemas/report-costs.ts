import { z } from "zod";

import { money } from "./common";
import { reportedWedding, reportPage } from "./reports";

/*
 * What the weddings cost AMPM and leave it (TW-83, permission-matrix §5.16 "Internal cost and margin variance", D-342).
 * RESTRICTED-FINANCE throughout: a report of its own, so the one on what families pay never holds a cost.
 */

const count = z.number().int().nonnegative();

/** `finance.margin_target`: how much of a wedding's price AMPM means to keep, in per cent. Nothing while it is 0. */
export const marginTargetPolicy = z
  .object({ percent: z.number().int().min(0).max(100).default(0) })
  .strict();
export type MarginTargetPolicy = z.infer<typeof marginTargetPolicy>;

const costFigures = {
  /** What the family approved, over every line. */
  approved: money,
  /** What the approved lines are expected to cost AMPM. */
  cost: money,
  /** What was spent so far, on every line. */
  spent: money,
  /** How much of that is past what its line was expected to cost. */
  overspent: money,
  /** What the approved lines with a known cost leave; below zero is a loss. */
  margin: money,
  /** The same as a part of what the family approved for them, to one decimal; null while there are none. */
  marginPercent: z.number().nullable(),
  /** Approved lines nobody has given a cost yet, which the margin leaves out. */
  uncosted: count,
};

export const marginReportRow = z.object({ wedding: reportedWedding, ...costFigures }).strict();
export type MarginReportRow = z.infer<typeof marginReportRow>;

export const marginReport = reportPage(
  marginReportRow,
  z
    .object({
      weddings: count,
      ...costFigures,
      /** What AMPM means to keep, in per cent, and how many weddings leave less; null while no target is set. */
      target: z.object({ percent: z.number(), under: count }).strict().nullable(),
    })
    .strict(),
);
export type MarginReport = z.infer<typeof marginReport>;
