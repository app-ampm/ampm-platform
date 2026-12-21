import { formatDay, listInWords, type LeadFunnelView, type LeadStatus } from "@ampm/core";

import { isOpenLead } from "./sales.format";

/*
 * What the lead report says in words (Admin-Reports): each card's title states what its numbers show, and
 * the line under the page's title says which days they cover. No React, no I/O.
 */

function countOf(view: LeadFunnelView, keep: (status: LeadStatus) => boolean): number {
  return view.byStatus.filter((row) => keep(row.status)).reduce((sum, row) => sum + row.count, 0);
}

/**
 * The first card's title: how many leads end as clients.
 *
 * @example
 * convertedFinding(view); // "1 in 6 leads becomes a client"
 */
export function convertedFinding(view: LeadFunnelView): string {
  const converted = countOf(view, (status) => status === "converted");
  if (converted === 0) return "No lead has become a client yet";
  if (converted === view.total) return "Every lead became a client";
  const oneIn = Math.round(view.total / converted);
  if (oneIn < 2) return "Most leads become clients";
  return `1 in ${oneIn} leads becomes a client`;
}

/**
 * The note under the bars: what became of all of them.
 *
 * @example
 * leadsNote(view); // "12 leads in all: 9 still open, 2 now clients and 1 closed."
 */
export function leadsNote(view: LeadFunnelView): string {
  const parts = [
    { count: countOf(view, isOpenLead), words: "still open" },
    { count: countOf(view, (status) => status === "converted"), words: "now clients" },
    { count: countOf(view, (status) => status === "closed"), words: "closed" },
  ]
    .filter((part) => part.count > 0)
    .map((part) => `${part.count} ${part.words}`);
  const total = view.total === 1 ? "1 lead" : `${view.total} leads`;
  return `${total} in all: ${listInWords(parts)}.`;
}

/**
 * The second card's title: where most of them came from, by name.
 *
 * @example
 * sourceFinding(view); // "Instagram brings the most leads"
 */
export function sourceFinding(view: LeadFunnelView): string {
  const most = Math.max(0, ...view.bySource.map((source) => source.count));
  const top = view.bySource.filter((source) => source.count === most).map((source) => source.name);
  if (top.length === 1) return `${top[0]} brings the most leads`;
  if (top.length === view.bySource.length) return "Every source brings as many leads";
  return `${listInWords(top)} bring the most leads`;
}

/** The days the numbers cover, under the page's title: "9 Oct 2026 to 8 Nov 2026", or all of them. */
export function rangeInWords(range: {
  readonly from?: string | undefined;
  readonly to?: string | undefined;
}): string {
  if (!range.from || !range.to) return "Every lead we have had";
  return `${formatDay(range.from)} to ${formatDay(range.to)}`;
}
