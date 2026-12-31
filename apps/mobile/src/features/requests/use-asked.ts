import { useClientRequests } from "@ampm/api-client";

export type Requests = ReturnType<typeof useClientRequests>;

const isEmpty = ({ items, isPending, isError }: Requests): boolean =>
  !isPending && !isError && items.length === 0;

/** What the family has asked AMPM: what is still open, and what is settled. */
export interface Asked {
  readonly open: Requests;
  readonly settled: Requests;
  /** They never asked for anything; false while nobody knows. */
  readonly isNone: boolean;
}

/** Both halves of what the family has asked (CP-36), of every wedding of theirs. */
export function useAsked(): Asked {
  const open = useClientRequests({ state: "open" });
  const settled = useClientRequests({ state: "settled" });
  return { open, settled, isNone: isEmpty(open) && isEmpty(settled) };
}
