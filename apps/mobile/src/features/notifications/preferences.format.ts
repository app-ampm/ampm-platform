import {
  isAppError,
  NOTIFICATION_TOPICS,
  type NotificationChannel,
  type TopicChannelState,
} from "@ampm/core";

/** A channel in words, as the preferences list it. */
const CHANNEL_LABEL: Record<NotificationChannel, string> = {
  in_app: "In the app",
  email: "Email",
  whatsapp: "WhatsApp",
  sms: "SMS",
  push: "Phone notification",
};

export function channelLabel(channel: NotificationChannel): string {
  return CHANNEL_LABEL[channel];
}

/** A topic's name and what it covers, from the shared catalogue; the key itself if it is unknown. */
export function topicCopy(key: string): { readonly label: string; readonly description: string } {
  const topic = NOTIFICATION_TOPICS.find((candidate) => candidate.key === key);
  return topic
    ? { label: topic.label, description: topic.description }
    : { label: key, description: "" };
}

/**
 * Why a channel cannot be changed, under its switch: a mandatory topic is always on, and WhatsApp
 * waits for the opt-in (U-10). Nothing for a channel the person may change.
 */
export function channelNote(state: TopicChannelState, mandatory: boolean): string | undefined {
  if (!state.locked) return undefined;
  if (mandatory) return "Always on: AMPM must be able to reach you about this.";
  if (state.channel === "whatsapp") return "Opt in to WhatsApp below to use it.";
  return undefined;
}

/** A refused change in the API's words when it says why (a conflict), otherwise a plain line. */
export function saveFailure(failure: Error): string {
  return isAppError(failure) && failure.code === "conflict"
    ? failure.message
    : "Could not save that. Try again.";
}
