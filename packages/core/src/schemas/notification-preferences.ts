import { z } from "zod";

import { isoDateTime } from "./common";
import { notificationChannel } from "./notification";

/**
 * One channel of one topic as its person sees it: on or off, and whether they may change it. A
 * mandatory topic's channels are locked on; WhatsApp is locked off until the person opts in (U-10).
 */
export const topicChannelState = z.object({
  channel: notificationChannel,
  enabled: z.boolean(),
  locked: z.boolean(),
});
export type TopicChannelState = z.infer<typeof topicChannelState>;

/** One topic of the person's preferences; its words come from `NOTIFICATION_TOPICS` by key. */
export const topicPreference = z.object({
  topic: z.string(),
  mandatory: z.boolean(),
  channels: z.array(topicChannelState),
});
export type TopicPreference = z.infer<typeof topicPreference>;

/**
 * Whether a client has opted in to WhatsApp, and to which notice (U-10). Null for the team, who are
 * not offered WhatsApp.
 */
export const whatsappOptIn = z.object({
  optedIn: z.boolean(),
  consentVersion: z.string().nullable(),
  optedInAt: isoDateTime.nullable(),
  /** Whether the account has a mobile to send to; opting in needs one. */
  hasMobile: z.boolean(),
});
export type WhatsappOptIn = z.infer<typeof whatsappOptIn>;

/**
 * The signed-in person's notification preferences (`GET /me/notification-preferences`, W2 slice 2c,
 * D-211): every topic offered to them, in order, and the WhatsApp opt-in.
 *
 * @example
 * return notificationPreferences.parse({ topics, whatsapp: null });
 */
export const notificationPreferences = z.object({
  topics: z.array(topicPreference),
  whatsapp: whatsappOptIn.nullable(),
});
export type NotificationPreferences = z.infer<typeof notificationPreferences>;

/** Turn one channel of one topic on or off (`PUT /me/notification-preferences/:topic`). */
export const setTopicPreference = z.object({
  channel: notificationChannel,
  enabled: z.boolean(),
});
export type SetTopicPreference = z.infer<typeof setTopicPreference>;

/**
 * Opt in to WhatsApp (`PUT /me/whatsapp-opt-in`), naming the notice the person was shown: it must be
 * the current `WHATSAPP_CONSENT_NOTICE.version`, or the opt-in is refused.
 */
export const whatsappOptInRequest = z.object({
  noticeVersion: z.string().min(1).max(64),
});
export type WhatsappOptInRequest = z.infer<typeof whatsappOptInRequest>;
