import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { PUSH_CHANNEL_ID } from "@ampm/core";

import type { PushChoice, PushPermission, PushPhone } from "./push-phone.types";

/** The app's project at Expo, from `extra.eas.projectId` in app.json; a push token belongs to it. */
const projectId: string | undefined =
  Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;

// While the app is open a push goes quietly to the notification list: no banner over the screen.
Notifications.setNotificationHandler({
  handleNotification: () =>
    Promise.resolve({
      shouldShowBanner: false,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
});

function permissionOf(status: Notifications.NotificationPermissionsStatus): PushPermission {
  if (status.granted) return "granted";
  return status.canAskAgain ? "askable" : "blocked";
}

/** Android shows no prompt, and no push, until the app has a channel. Does nothing on an iPhone. */
async function makeChannel(): Promise<void> {
  await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
    name: "AMPM updates",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

const choiceKey = (userId: string): string => `ampm.push.${userId}`;

function choiceOf(stored: string | null): PushChoice | null {
  return stored === "on" || stored === "off" ? stored : null;
}

export const PUSH_PHONE: PushPhone = {
  isSupported: projectId !== undefined,
  permission: async () => permissionOf(await Notifications.getPermissionsAsync()),
  ask: async () => {
    await makeChannel();
    return permissionOf(
      await Notifications.requestPermissionsAsync({
        ios: { allowAlert: true, allowSound: true, allowBadge: false },
      }),
    );
  },
  registration: async () => {
    if (projectId === undefined) throw new Error("This build has no Expo project id");
    await makeChannel();
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    return { token: data, platform: Platform.OS === "ios" ? "ios" : "android" };
  },
  forget: async () => {
    // Each on its own: one failing must not keep the other from running.
    await Notifications.unregisterForNotificationsAsync().catch(() => undefined);
    await Notifications.dismissAllNotificationsAsync().catch(() => undefined);
  },
  readChoice: async (userId) =>
    choiceOf(await SecureStore.getItemAsync(choiceKey(userId)).catch(() => null)),
  keepChoice: (userId, choice) =>
    SecureStore.setItemAsync(choiceKey(userId), choice).catch(() => undefined),
};

/**
 * The data of the push the person last tapped, the one that opened the app included, until
 * `clearTappedPush`; null without one. It comes from the phone's system, so read it through a schema.
 *
 *   const pushed = pushData.safeParse(useTappedPush());
 */
export function useTappedPush(): unknown {
  return Notifications.useLastNotificationResponse()?.notification.request.content.data ?? null;
}

/** Call once the tapped push has been opened, so it is never opened twice. */
export function clearTappedPush(): void {
  Notifications.clearLastNotificationResponse();
}
