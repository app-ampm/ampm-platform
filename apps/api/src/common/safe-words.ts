import { scrubText } from "@ampm/core";

/** How Prisma begins what it says of a failed query: it goes on to quote the query with its values. */
const QUOTED_QUERY = /Invalid `[^`]*`/;

/**
 * What an error says, fit for the log: of a failed query only the last line, which says what went wrong without
 * the values it was asked with, and nobody's address, number or token in any of it.
 *
 * @example
 * this.logger.error("job.failed", { error: safeWords(String(error)) }, error);
 */
export function safeWords(text: string): string {
  const words = QUOTED_QUERY.test(text) ? (text.trim().split("\n").at(-1) ?? "") : text;
  return scrubText(words);
}
