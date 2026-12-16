import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  notificationPreferences,
  type NotificationPreferences,
  type SetTopicPreference,
} from "@ampm/core";

import { useApiClient } from "../provider";

/*
 * The signed-in person's own notification preferences (W2 slice 2c, D-211): per topic and channel,
 * and a client's WhatsApp opt-in (U-10). Every change answers the whole preferences view, which
 * replaces the cached one, so a toggle shows its server state at once.
 */

export const NOTIFICATION_PREFERENCES_QUERY_KEY = ["me", "notification-preferences"] as const;

/** The address that turns one channel of one topic on or off. */
export function topicPreferencePath(topic: string): string {
  return `/me/notification-preferences/${encodeURIComponent(topic)}`;
}

/**
 * The person's preferences: each topic offered to them with its channels, and the WhatsApp opt-in
 * (null for the team).
 *
 *   const { data } = useNotificationPreferences();
 *   data?.topics.find((topic) => topic.topic === "requests")?.channels;
 */
export function useNotificationPreferences(options: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery<NotificationPreferences>({
    queryKey: NOTIFICATION_PREFERENCES_QUERY_KEY,
    queryFn: ({ signal }) =>
      api.get("/me/notification-preferences", notificationPreferences, signal),
    enabled: options.enabled ?? true,
  });
}

/** Puts the server's answer in the cache in place of the old view. */
function useStorePreferences() {
  const queryClient = useQueryClient();
  return (view: NotificationPreferences) =>
    queryClient.setQueryData(NOTIFICATION_PREFERENCES_QUERY_KEY, view);
}

/** One channel of one topic, on or off. */
export interface TopicChoice extends SetTopicPreference {
  readonly topic: string;
}

/**
 * Turns one channel of one topic on or off. A mandatory topic answers `conflict`, as does WhatsApp
 * before the opt-in.
 *
 *   setTopic.mutate({ topic: "requests", channel: "email", enabled: false });
 */
export function useSetTopicPreference() {
  const api = useApiClient();
  const store = useStorePreferences();
  return useMutation<NotificationPreferences, Error, TopicChoice>({
    mutationFn: ({ topic, channel, enabled }) =>
      api.request(topicPreferencePath(topic), {
        method: "PUT",
        body: { channel, enabled },
        schema: notificationPreferences,
      }),
    onSuccess: store,
  });
}

/**
 * Opts in to WhatsApp under the notice the person was shown (`WHATSAPP_CONSENT_NOTICE.version`); a
 * changed notice or an account with no mobile answers `conflict`.
 *
 *   optIn.mutate(WHATSAPP_CONSENT_NOTICE.version);
 */
export function useWhatsappOptIn() {
  const api = useApiClient();
  const store = useStorePreferences();
  return useMutation<NotificationPreferences, Error, string>({
    mutationFn: (noticeVersion) =>
      api.request("/me/whatsapp-opt-in", {
        method: "PUT",
        body: { noticeVersion },
        schema: notificationPreferences,
      }),
    onSuccess: store,
  });
}

/**
 * Opts out of WhatsApp; notices then go by email or in the app.
 *
 *   optOut.mutate();
 */
export function useWhatsappOptOut() {
  const api = useApiClient();
  const store = useStorePreferences();
  return useMutation<NotificationPreferences, Error, void>({
    mutationFn: () =>
      api.request("/me/whatsapp-opt-in", { method: "DELETE", schema: notificationPreferences }),
    onSuccess: store,
  });
}
