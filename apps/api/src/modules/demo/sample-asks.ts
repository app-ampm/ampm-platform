import type { Prisma } from "../../generated/prisma/client.js";
import { DEMO_USER } from "./demo-baseline.js";

/* What AMPM asked the sample wedding's invented family about a version of a design or of a menu (D-337, D-380). */

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_TO_ANSWER = 7;

export const daysAgo = (now: Date, days: number): Date => new Date(now.getTime() - days * DAY_MS);

/** How far a version got with the family. */
export interface SampleShown {
  readonly status: "shared" | "approved" | "revision_requested" | "superseded";
  /** How many days ago the family was shown it. */
  readonly shared: number;
  /** What they answered, how many days ago, and their words. */
  readonly said?: readonly [
    decision: "approved" | "revision_requested",
    daysAgo: number,
    comment: string,
  ];
}

interface SampleQuestion {
  readonly id: string;
  readonly projectId: string;
  readonly recordType: "design_version" | "menu_version";
  readonly recordId: string;
  readonly versionNumber: number;
}

/** Writes the question a version is, with their answer; answers with what the version says of it. */
export async function askSample(
  db: Pick<Prisma.TransactionClient, "approval">,
  question: SampleQuestion,
  { status, shared, said }: SampleShown,
  now: Date,
) {
  const by = { createdBy: DEMO_USER.id };
  const [decision, days = 0, comment = null] = said ?? [];
  const decidedAt = decision ? daysAgo(now, days) : null;
  const answer = decision &&
    decidedAt && { approverUserId: DEMO_USER.id, decision, comment, decidedAt, ...by };
  await db.approval.create({
    data: {
      ...question,
      requestedByUserId: DEMO_USER.id,
      requestedAt: daysAgo(now, shared),
      answerBy: daysAgo(now, shared - DAYS_TO_ANSWER),
      status: status === "shared" ? "submitted" : status,
      decidedAt,
      ...by,
      ...(answer && { decisions: { create: answer } }),
    },
  });
  return {
    status,
    sharedAt: daysAgo(now, shared),
    sharedBy: DEMO_USER.id,
    approvalId: question.id,
    ...(decidedAt && { decidedAt, decidedBy: DEMO_USER.id }),
  };
}
