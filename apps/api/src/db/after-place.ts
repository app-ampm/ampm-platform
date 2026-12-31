/**
 * Going on with a list from a place in it. The place is what the last row was sorted by, kept in the cursor: Prisma's own
 * cursor reads that row again and finds nothing once somebody finished it, or starts anew where it was moved to.
 */

/** One thing a list is sorted by: the rows that have the same of it as the place, and those that come later. */
export interface SortKey<Where> {
  readonly same: Where;
  /** Null when nothing comes later: the place has none, and those without one stand last. */
  readonly later: Where | null;
}

/**
 * The rows after a place: later by the first key, or the same there and later by the next, and so on.
 *
 *   afterPlace([{ same: { dueDate }, later: { dueDate: { gt: dueDate } } }, { same: { id }, later: { id: { gt: id } } }])
 */
export function afterPlace<Where extends object>(
  keys: readonly SortKey<Where>[],
): { OR: { AND: Where[] }[] } {
  return {
    OR: keys.flatMap(({ later }, index) =>
      later === null ? [] : [{ AND: [...keys.slice(0, index).map(({ same }) => same), later] }],
    ),
  };
}

export const justAfter = (moment: Date): Date => new Date(moment.getTime() + 1);

/**
 * One moment as the database holds it: to the microsecond, where it is read to the millisecond. What SQL
 * wrote stands a little after the moment read, so it is never equal to it.
 */
export const during = (moment: Date) => ({ gte: moment, lt: justAfter(moment) });
