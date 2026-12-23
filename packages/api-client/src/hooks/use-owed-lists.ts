import { useQuery } from "@tanstack/react-query";
import {
  dueBillList,
  dueMilestoneList,
  type DueBill,
  type DueMilestone,
  type PaymentsView,
  type PaymentsViews,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";

/*
 * What is owed over every wedding the reader reaches (TW-82, D-325): by clients to AMPM, and by AMPM to hotels and
 * vendors, which fewer people may read. Two lists, never one, since the second is no client's figure (A-4).
 */

/** Both lists and their headings hang under this. */
export const OWED_QUERY_KEY = ["owed"] as const;

const MILESTONES = "/projects-admin/payment-milestones";
const BILLS = "/projects-admin/bills";

const searchOf = (view: PaymentsView, cursor: string | undefined): string =>
  `?view=${view}${cursor ? `&cursor=${cursor}` : ""}`;

interface ReadOptions {
  readonly enabled?: boolean;
}

/**
 * The milestones clients owe, in one view: late, due within 30 days, later, or paid.
 *
 *   const late = useDueMilestones("late");
 */
export function useDueMilestones(view: PaymentsView, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<DueMilestone>(
    [...OWED_QUERY_KEY, "milestones", view],
    (cursor, signal) => api.get(`${MILESTONES}${searchOf(view, cursor)}`, dueMilestoneList, signal),
    options,
  );
}

/** The bills of hotels and vendors the reader may see, in one view. */
export function useDueBills(view: PaymentsView, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<DueBill>(
    [...OWED_QUERY_KEY, "bills", view],
    (cursor, signal) => api.get(`${BILLS}${searchOf(view, cursor)}`, dueBillList, signal),
    options,
  );
}

/** How many each view of the milestones holds, and what is owed on them: the headings above the list. */
export function useDueMilestoneViews({ enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<PaymentsViews>({
    queryKey: [...OWED_QUERY_KEY, "milestones", "views"],
    queryFn: async ({ signal }) =>
      (await api.get(`${MILESTONES}?limit=1`, dueMilestoneList, signal)).views,
    enabled,
  });
}

/** The same of the bills. */
export function useDueBillViews({ enabled = true }: ReadOptions = {}) {
  const api = useApiClient();
  return useQuery<PaymentsViews>({
    queryKey: [...OWED_QUERY_KEY, "bills", "views"],
    queryFn: async ({ signal }) => (await api.get(`${BILLS}?limit=1`, dueBillList, signal)).views,
    enabled,
  });
}
