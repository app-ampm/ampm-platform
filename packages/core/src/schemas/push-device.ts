import { z } from "zod";

import { uuid } from "./common";

/** The phone systems a push reaches (`push_tokens.platform`). */
export const pushPlatform = z.enum(["ios", "android"]);
export type PushPlatform = z.infer<typeof pushPlatform>;

/**
 * The Android notification channel every push goes to: the API names it in each push and the app creates
 * it. Android drops a push to a channel the app never made.
 */
export const PUSH_CHANNEL_ID = "default";

/**
 * Register the phone the person is signed in on for pushes (`PUT /me/push-device`, W8 slice 8c, D-245):
 * the token Expo gave the app once the person allowed notifications.
 */
export const registerPushDevice = z.object({
  token: z
    .string()
    .max(255)
    .regex(/^Expo(nent)?PushToken\[[^\]\s]+\]$/, "Not an Expo push token"),
  platform: pushPlatform,
});
export type RegisterPushDevice = z.infer<typeof registerPushDevice>;

/**
 * Whether AMPM can send pushes at all, and whether this phone is registered for them (`GET
 * /me/push-device`). The app asks for permission only while `available`, so the one time iOS shows its
 * prompt is never spent before a push can arrive.
 *
 * @example
 * return pushDeviceState.parse({ available: true, registered: false });
 */
export const pushDeviceState = z.object({ available: z.boolean(), registered: z.boolean() });
export type PushDeviceState = z.infer<typeof pushDeviceState>;

/**
 * What a push carries for the app to open: the notice's template and its subject. It arrives from the
 * phone's system, so the app reads it through this schema and opens nothing it does not recognise.
 *
 * @example
 * const pushed = pushData.safeParse(tapped);
 */
export const pushData = z.object({
  templateKey: z.string(),
  entityType: z.string().optional(),
  entityId: uuid.optional(),
});
export type PushData = z.infer<typeof pushData>;
