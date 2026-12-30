import {
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from "@tanstack/react-query";
import {
  notificationPage,
  notificationView,
  ownNotificationCount,
  ownNotificationsMarked,
  type NotificationPage,
  type NotificationView,
  type OwnNotificationCount,
  type OwnNotificationsMarked,
} from "@ampm/core";

import { atOnce, withLines } from "../at-once";
import { useApiClient } from "../provider";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";

/*
 * The signed-in person's own inbox (`/me/notifications`, W2, D-209), for staff, clients and demo
 * prospects alike: their in-app notices, newest first, `delivered` until read, then `read`. Every hook
 * sits under one key, so marking read refreshes the list and the badge together.
 */

export const OWN_NOTIFICATIONS_QUERY_KEY = ["me", "notifications"] as const;
const LIST_KEY = [...OWN_NOTIFICATIONS_QUERY_KEY, "list"] as const;
const UNREAD_COUNT_KEY = [...OWN_NOTIFICATIONS_QUERY_KEY, "unread-count"] as const;

/** What of the inbox to show: only what is not seen yet, or one kind (a key of `NOTIFICATION_TOPICS`). */
export interface NotificationsShown {
  readonly limit?: number;
  readonly unread?: boolean;
  readonly topic?: string | undefined;
}

/** The list's address for one page. */
export function ownNotificationsPath(
  cursor: string | undefined,
  { limit = 30, unread = false, topic }: NotificationsShown = {},
): string {
  const params = new URLSearchParams();
  if (cursor) params.set("cursor", cursor);
  params.set("limit", String(limit));
  if (unread) params.set("unread", "true");
  if (topic) params.set("topic", topic);
  return `/me/notifications?${params.toString()}`;
}

/**
 * The own inbox, cursor-paginated for a Load more footer.
 *
 *   const inbox = useOwnNotifications();
 *   const unread = useOwnNotifications({ unread: true });
 */
export function useOwnNotifications(
  shown: NotificationsShown = {},
  options: CursorListOptions = {},
) {
  const api = useApiClient();
  return useCursorList<NotificationView>(
    [...LIST_KEY, shown],
    (cursor, signal) => api.get(ownNotificationsPath(cursor, shown), notificationPage, signal),
    options,
  );
}

/**
 * How many own notices are unread, for the header badge.
 *
 *   const { data } = useOwnUnreadCount(); // data?.unread === 3
 */
export function useOwnUnreadCount(options: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<OwnNotificationCount>({
    queryKey: UNREAD_COUNT_KEY,
    queryFn: ({ signal }) =>
      api.get("/me/notifications/unread-count", ownNotificationCount, signal),
    enabled: options.enabled ?? true,
  });
}

const isUnread = ({ status }: NotificationView): boolean => status === "delivered";

/** Shows one notice as read, or every one, on what the pages have read. */
export function showRead(queries: QueryClient, id: string | null): void {
  let marked = 0;
  const read = (notice: NotificationView): NotificationView => {
    if (!isUnread(notice) || (id !== null && notice.id !== id)) return notice;
    marked = 1;
    return { ...notice, status: "read" };
  };
  queries.setQueriesData<InfiniteData<NotificationPage>>(
    { queryKey: LIST_KEY },
    (old) => old && withLines<NotificationView, NotificationPage>(old, read),
  );
  queries.setQueryData<OwnNotificationCount>(
    UNREAD_COUNT_KEY,
    (old) => old && { ...old, unread: id === null ? 0 : Math.max(0, old.unread - marked) },
  );
}

/** Marks read, on the pages at once (D-464), and has the list and the badge read again after. */
function useMarkRead<Answer, Given>(
  idOf: (given: Given) => string | null,
  send: (given: Given) => Promise<Answer>,
) {
  const queries = useQueryClient();
  return useMutation<Answer, Error, Given>({
    mutationFn: (given) => {
      const show = (): void => showRead(queries, idOf(given));
      return atOnce(queries, OWN_NOTIFICATIONS_QUERY_KEY, show, () => send(given));
    },
    onSettled: () => queries.invalidateQueries({ queryKey: OWN_NOTIFICATIONS_QUERY_KEY }),
  });
}

/**
 * Marks one own notice read (`POST /me/notifications/:id/read`); a notice already read stays read. A
 * `not_found` error means it is not in the caller's inbox.
 *
 *   markRead.mutate(notice.id);
 */
export function useMarkNotificationRead() {
  const api = useApiClient();
  return useMarkRead<NotificationView, string>(
    (id) => id,
    (id) =>
      api.request(`/me/notifications/${id}/read`, { method: "POST", schema: notificationView }),
  );
}

/**
 * Marks every own unread notice read (`POST /me/notifications/read-all`); answers how many moved.
 *
 *   markAll.mutate();
 */
export function useMarkAllNotificationsRead() {
  const api = useApiClient();
  return useMarkRead<OwnNotificationsMarked, void>(
    () => null,
    () =>
      api.request("/me/notifications/read-all", { method: "POST", schema: ownNotificationsMarked }),
  );
}
