import { TASK_STEPS_MAX } from "@ampm/core";

import { clipped } from "./review-words.js";
import type { TouchedWork } from "./touched-work.service.js";

/** One person who looks again, and what of their own the change touches. */
export interface PersonTouched {
  readonly userId: string;
  readonly steps: readonly string[];
}

/** Who can look at a change, and who does whatever nobody can. */
interface Lookers {
  readonly leadId: string;
  /** Those of the owners who can open a task of the wedding. */
  readonly openers: ReadonlySet<string>;
  readonly changedByUserId: string;
}

/** As many steps as a task takes, the last of them saying how many more there are. */
function fitted(titles: readonly string[]): string[] {
  if (titles.length <= TASK_STEPS_MAX) return titles.map(clipped);
  const kept = titles.slice(0, TASK_STEPS_MAX - 1);
  return [...kept.map(clipped), `And ${titles.length - kept.length} more`];
}

/**
 * Who looks again at a change: everyone who looks after something it touches, with that as their steps, and
 * whoever runs the wedding even when nothing of theirs is. They take what belongs to nobody, or to somebody who
 * has left. Whoever made the change is asked only about their own records: they know of the change itself.
 *
 * @example
 * peopleTouched([{ ownerId: priya, title: "Book the tent" }], { leadId: arjun, openers, changedByUserId: arjun });
 * // [{ userId: priya, steps: ["Book the tent"] }]
 */
export function peopleTouched(
  work: readonly TouchedWork[],
  { leadId, openers, changedByUserId }: Lookers,
): PersonTouched[] {
  const byPerson = new Map<string, string[]>();
  if (leadId !== changedByUserId) byPerson.set(leadId, []);
  for (const { ownerId, title } of work) {
    const userId = ownerId !== null && openers.has(ownerId) ? ownerId : leadId;
    byPerson.set(userId, [...(byPerson.get(userId) ?? []), title]);
  }
  return [...byPerson].map(([userId, titles]) => ({ userId, steps: fitted(titles) }));
}
