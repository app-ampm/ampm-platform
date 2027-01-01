import type { CursorListResult } from "@ampm/api-client";

/**
 * Two lists as one: what is late, then what is due soon. The second begins once the first is read to its end, so that
 * nothing late stands under something that is not.
 *
 *   const owed = oneAfterTheOther(useDueBills("late"), useDueBills("soon"));
 */
export function oneAfterTheOther<Item>(
  first: CursorListResult<Item>,
  second: CursorListResult<Item>,
): CursorListResult<Item> {
  const reading = first.hasMore ? first : second;
  return {
    ...reading,
    items: first.hasMore ? first.items : [...first.items, ...second.items],
    isPending: first.isPending || second.isPending,
    isError: first.isError || second.isError,
    error: first.error ?? second.error,
    hasFailed: first.hasFailed || second.hasFailed,
    refetch: () => {
      first.refetch();
      second.refetch();
    },
  };
}
