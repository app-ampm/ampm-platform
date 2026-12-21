import {
  capitalised,
  isAppError,
  listInWords,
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

/** The same channel inside a sentence: "Email and in the app". */
const CHANNEL_IN_WORDS: Record<NotificationChannel, string> = {
  in_app: "in the app",
  email: "email",
  whatsapp: "WhatsApp",
  sms: "SMS",
  push: "phone",
};

/** The channels a topic reaches the person by, as the account lists them: "In the app and email". */
export function channelsLine(channels: readonly TopicChannelState[]): string {
  const on = channels.filter(({ enabled }) => enabled);
  return on.length === 0
    ? "Off"
    : capitalised(listInWords(on.map(({ channel }) => CHANNEL_IN_WORDS[channel])));
}

/** A topic's name and what it covers, from the shared catalogue; the key itself if it is unknown. */
export function topicCopy(key: string): { readonly label: string; readonly description: string } {
  const topic = NOTIFICATION_TOPICS.find((candidate) => candidate.key === key);
  return topic
    ? { label: topic.label, description: topic.description }
    : { label: key, description: "" };
}

/** Why none of a mandatory topic's switches move, said once under its name. */
export const MANDATORY_NOTE = "Always on, so we can reach you about it.";

/**
 * Why one channel cannot be changed, under its switch: WhatsApp waits for the opt-in (U-10). Nothing for a
 * channel the person may change, nor for a mandatory topic, which says why once (`MANDATORY_NOTE`).
 */
export function channelNote(state: TopicChannelState, mandatory: boolean): string | undefined {
  if (!state.locked || mandatory) return undefined;
  if (state.channel === "whatsapp") return "Say yes to WhatsApp on this page first.";
  return undefined;
}

/** A refused change in the API's words when it says why (a conflict), otherwise a plain line. */
export function saveFailure(failure: Error): string {
  return isAppError(failure) && failure.code === "conflict"
    ? failure.message
    : "That didn’t save. Try again.";
}
