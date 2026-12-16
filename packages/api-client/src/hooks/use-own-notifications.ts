import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  notificationPage,
  notificationView,
  ownNotificationCount,
  ownNotificationsMarked,
  type NotificationView,
  type OwnNotificationCount,
  type OwnNotificationsMarked,
} from "@ampm/core";

import { useApiClient } from "../provider";
import { useCursorList, type CursorListOptions } from "./use-cursor-list";

/*
 * The signed-in person's own inbox (`/me/notifications`, W2, D-209), for staff, clients and demo
 * prospects alike: their in-app notices, newest first, `delivered` until read, then `read`. Every hook
 * sits under one key, so marking read refreshes the list and the badge together.
 */

export const OWN_NOTIFICATIONS_QUERY_KEY = ["me", "notifications"] as const;
const UNREAD_COUNT_KEY = [...OWN_NOTIFICATIONS_QUERY_KEY, "unread-count"] as const;

/** The list's address for one page. */
export function ownNotificationsPath(cursor: string | undefined, limit: number): string {
  const params = new URLSearchParams();
  if (cursor) params.set("cursor", cursor);
  params.set("limit", String(limit));
  return `/me/notifications?${params.toString()}`;
}

/**
 * The own inbox, cursor-paginated for a Load more footer.
 *
 *   const inbox = useOwnNotifications();
 *   inbox.items.filter((notice) => notice.status === "delivered"); // the unread ones
 */
export function useOwnNotifications(limit = 30, options: CursorListOptions = {}) {
  const api = useApiClient();
  return useCursorList<NotificationView>(
    [...OWN_NOTIFICATIONS_QUERY_KEY, "list", { limit }],
    (cursor, signal) => api.get(ownNotificationsPath(cursor, limit), notificationPage, signal),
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

/** Refreshes the list and the badge after a read. */
function useRefreshInbox() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: OWN_NOTIFICATIONS_QUERY_KEY });
}

/**
 * Marks one own notice read (`POST /me/notifications/:id/read`); a notice already read stays read. A
 * `not_found` error means it is not in the caller's inbox.
 *
 *   markRead.mutate(notice.id);
 */
export function useMarkNotificationRead() {
  const api = useApiClient();
  const refresh = useRefreshInbox();
  return useMutation<NotificationView, Error, string>({
    mutationFn: (id) =>
      api.request(`/me/notifications/${id}/read`, { method: "POST", schema: notificationView }),
    onSuccess: refresh,
  });
}

/**
 * Marks every own unread notice read (`POST /me/notifications/read-all`); answers how many moved.
 *
 *   markAll.mutate();
 */
export function useMarkAllNotificationsRead() {
  const api = useApiClient();
  const refresh = useRefreshInbox();
  return useMutation<OwnNotificationsMarked, Error, void>({
    mutationFn: () =>
      api.request("/me/notifications/read-all", { method: "POST", schema: ownNotificationsMarked }),
    onSuccess: refresh,
  });
}
