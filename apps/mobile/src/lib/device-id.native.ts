import type { DeviceIdStore } from "@ampm/api-client";
import * as SecureStore from "expo-secure-store";

const KEY = "ampm.deviceId";

let cached: string | null | undefined;

/**
 * The phone's device id (D-232), in the secure store (Keychain, Keystore), read once and then held in
 * memory: it outlives sign-out; reinstalling the app makes it a new device. The API makes the id and the
 * typed client keeps it here.
 *
 *   <ApiProvider baseUrl={url} deviceIds={DEVICE_IDS}>
 */
export const DEVICE_IDS: DeviceIdStore = {
  read: async () => {
    if (cached === undefined) cached = await SecureStore.getItemAsync(KEY).catch(() => null);
    return cached;
  },
  keep: async (id) => {
    cached = id;
    await SecureStore.setItemAsync(KEY, id).catch(() => undefined);
  },
};
