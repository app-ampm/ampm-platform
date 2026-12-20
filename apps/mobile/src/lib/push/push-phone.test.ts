import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";

import { registerPushDevice } from "@ampm/core";

import { PUSH_PHONE } from "./push-phone";
import { PUSH_PHONE as WEB_PHONE, useTappedPush as useWebTap } from "./push-phone.web";

jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { extra: { eas: { projectId: "project-of-ampm" } } } },
}));

const USER = "0192f0c1-0000-7000-8000-000000000001";
const asked = jest.mocked(Notifications.requestPermissionsAsync);

describe("PUSH_PHONE on a phone", () => {
  it("is supported once the build knows AMPM's Expo project", () => {
    expect(PUSH_PHONE.isSupported).toBe(true);
  });

  it.each([
    [true, true, "granted"],
    [false, true, "askable"],
    [false, false, "blocked"],
  ] as const)("granted %s, can ask %s reads as %s", async (granted, canAskAgain, expected) => {
    const answer = { ...(await Notifications.getPermissionsAsync()), granted, canAskAgain };
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce(answer);
    expect(await PUSH_PHONE.permission()).toBe(expected);
  });

  it("makes the Android channel the API sends to before asking", async () => {
    await PUSH_PHONE.ask();
    const channel = jest.mocked(Notifications.setNotificationChannelAsync);
    expect(channel).toHaveBeenCalledWith("default", expect.anything());
    expect(channel.mock.invocationCallOrder[0]).toBeLessThan(
      asked.mock.invocationCallOrder[0] ?? 0,
    );
  });

  it("registers with a token the API accepts, from AMPM's project", async () => {
    const phone = await PUSH_PHONE.registration();
    expect(registerPushDevice.safeParse(phone).success).toBe(true);
    expect(Notifications.getExpoPushTokenAsync).toHaveBeenCalledWith({
      projectId: "project-of-ampm",
    });
  });

  it("forgets the phone without ever failing, and still clears what is on it", async () => {
    jest
      .mocked(Notifications.unregisterForNotificationsAsync)
      .mockRejectedValueOnce(new Error("offline"));
    await expect(PUSH_PHONE.forget()).resolves.toBeUndefined();
    expect(Notifications.dismissAllNotificationsAsync).toHaveBeenCalled();
  });

  it("keeps each person's answer apart, and reads anything else as never asked", async () => {
    await PUSH_PHONE.keepChoice(USER, "off");
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith(`ampm.push.${USER}`, "off");
    jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce("on");
    expect(await PUSH_PHONE.readChoice(USER)).toBe("on");
    jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce("maybe");
    expect(await PUSH_PHONE.readChoice(USER)).toBeNull();
  });

  it("stays quiet while the app is open, but keeps the notice in the phone's list", async () => {
    const handler = jest.mocked(Notifications.setNotificationHandler).mock.calls[0]?.[0];
    if (!handler) throw new Error("no handler was set");
    const shown: unknown = await Reflect.apply(handler.handleNotification, null, []);
    expect(shown).toMatchObject({ shouldShowBanner: false, shouldShowList: true });
  });
});

describe("PUSH_PHONE in the browser", () => {
  it("supports nothing and never fails at sign-out", async () => {
    expect(WEB_PHONE.isSupported).toBe(false);
    expect(useWebTap()).toBeNull();
    await expect(WEB_PHONE.forget()).resolves.toBeUndefined();
  });
});
