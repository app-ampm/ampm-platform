import type { OwnFeedback, WeddingFeedback } from "@ampm/core";

import type { FeedbackRow } from "./afterwards.repository.js";

/** What somebody told AMPM, as they read it themselves. */
export const toOwnFeedback = (row: FeedbackRow): OwnFeedback => ({
  rating: row.rating,
  keepDoing: row.keepDoing,
  mayQuote: row.mayQuote,
  sentAt: row.submittedAt.toISOString(),
});

/** The same for the team, with who said it. */
export const toWeddingFeedback = (rows: readonly FeedbackRow[]): WeddingFeedback => ({
  items: rows.map((row) => ({ id: row.id, name: row.submitter.name, ...toOwnFeedback(row) })),
});
