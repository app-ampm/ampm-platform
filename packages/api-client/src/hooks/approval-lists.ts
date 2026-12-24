import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import {
  approvalListQuery,
  type ApprovalCounts,
  type ApprovalListQuery,
  type ApprovalStatus,
  type ClientApproval,
  type StaffApproval,
} from "@ampm/core";

import type { CursorPage } from "./use-cursor-list";

/*
 * The lists of approvals already on screen, put right with the answer itself (D-349). They are read again after every
 * answer; until that comes back, one just answered would stand among what waits and what is decided at once.
 */

type AnyApproval = ClientApproval | StaffApproval;
type Pages<Approval> = InfiniteData<CursorPage<Approval>, string | undefined>;
type Asked = Pick<ApprovalListQuery, "state" | "projectId" | "recordType" | "recordId">;

const DECIDED: readonly ApprovalStatus[] = ["approved", "rejected", "revision_requested"];
const IN_STATE: Readonly<Record<NonNullable<Asked["state"]>, (status: ApprovalStatus) => boolean>> =
  {
    waiting: (status) => status === "submitted",
    decided: (status) => DECIDED.includes(status),
    settled: (status) => status === "superseded" || DECIDED.includes(status),
  };

/** Whether the server would put it in the list that was asked for this way. */
function belongs(
  approval: AnyApproval,
  { state, projectId, recordType, recordId }: Asked,
): boolean {
  return (
    (!state || IN_STATE[state](approval.status)) &&
    (!projectId || projectId === approval.wedding.id) &&
    (!recordType || recordType === approval.recordType) &&
    (!recordId || recordId === approval.recordId)
  );
}

/** Among what is settled, the newest question first; as they are where its place is on a page not loaded yet. */
function put<Approval extends AnyApproval>(
  pages: ReadonlyArray<CursorPage<Approval>>,
  approval: Approval,
): Array<CursorPage<Approval>> {
  const isOlder = (one: Approval): boolean => one.requestedAt < approval.requestedAt;
  const holding = pages.findIndex(({ items }) => items.some(isOlder));
  const last = pages.length - 1;
  const at = holding === -1 && pages[last]?.nextCursor === null ? last : holding;
  return pages.map((page, index) => {
    if (index !== at) return page;
    const place = page.items.findIndex(isOlder);
    const before = place === -1 ? page.items : page.items.slice(0, place);
    return { ...page, items: [...before, approval, ...page.items.slice(before.length)] };
  });
}

function withApproval<Approval extends AnyApproval>(
  { pages, ...rest }: Pages<Approval>,
  approval: Approval,
  asked: Asked,
): Pages<Approval> {
  const isIt = ({ id }: Approval): boolean => id === approval.id;
  const isHere = pages.some(({ items }) => items.some(isIt));
  if (!belongs(approval, asked)) {
    if (!isHere) return { pages, ...rest };
    const others = pages.map((page) => ({
      ...page,
      items: page.items.filter((one) => !isIt(one)),
    }));
    return { ...rest, pages: others };
  }
  if (isHere) {
    const swapped = pages.map((page) => ({
      ...page,
      items: page.items.map((one) => (isIt(one) ? approval : one)),
    }));
    return { ...rest, pages: swapped };
  }
  // What waits stands by the day it is due, which nobody answering changes: a new one comes with the list.
  return approval.status === "submitted"
    ? { pages, ...rest }
    : { ...rest, pages: put(pages, approval) };
}

/**
 * Put an approval that was just answered, or whose day was moved, where it now belongs in every list already read:
 * out of what waits, and into what is decided. `root` is the key the lists hang under, the team's or the family's.
 *
 *   onSuccess: (approval) => moveInLists(queryClient, APPROVALS_QUERY_KEY, approval),
 */
export function moveInLists<Approval extends AnyApproval>(
  queryClient: QueryClient,
  root: readonly string[],
  approval: Approval,
): void {
  const queryKey = [...root, "list"];
  for (const { queryKey: key } of queryClient.getQueryCache().findAll({ queryKey })) {
    const asked = approvalListQuery.safeParse(key[queryKey.length]).data;
    if (!asked) continue;
    queryClient.setQueryData<Pages<Approval>>(
      key,
      (list) => list && withApproval(list, approval, asked),
    );
  }
}

/** Which of the counts holds an approval with this status; none for one that was never sent, or was replaced. */
const COUNTED: Readonly<Partial<Record<ApprovalStatus, keyof ApprovalCounts>>> = {
  submitted: "waiting",
  approved: "approved",
  revision_requested: "changesAsked",
  rejected: "declined",
};

/**
 * The counts once an answer has settled an approval that waited; the same while it still waits for another of them.
 *
 * @example
 * countsAfter({ waiting: 2, approved: 1, changesAsked: 0, declined: 0 }, "approved"); // waiting 1, approved 2
 */
export function countsAfter(counts: ApprovalCounts, status: ApprovalStatus): ApprovalCounts {
  const now = COUNTED[status];
  if (!now || now === "waiting") return counts;
  return { ...counts, waiting: Math.max(0, counts.waiting - 1), [now]: counts[now] + 1 };
}
