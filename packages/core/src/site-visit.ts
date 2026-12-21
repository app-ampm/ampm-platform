import { indiaDay } from "./dates";
import type { SiteVisitStatus } from "./schemas/site-visits";

/** What decides whether a visit can be talked about yet. */
export interface VisitStanding {
  readonly status: SiteVisitStatus;
  /** The day it is planned for, as an ISO date-time whose text writes that day. */
  readonly scheduledAt: string;
}

/**
 * Whether the client can say what they thought of a visit: it has taken place, or its day has come in
 * India and nobody called it off (AMPM may mark it completed only later). The API refuses their words
 * until then, and the client's page asks for them only from then (D-274).
 *
 *   canReviewVisit(visit, new Date()) // false for next week's visit, and for a cancelled one
 */
export function canReviewVisit({ status, scheduledAt }: VisitStanding, now: Date): boolean {
  if (status === "cancelled") return false;
  return status === "completed" || scheduledAt.slice(0, 10) <= indiaDay(now);
}
