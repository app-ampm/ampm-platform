import type { DeviceIdStore } from "@ampm/api-client";

const KEY = "ampm.deviceId";

/**
 * The browser's device id (D-232), in localStorage: it outlives sign-out and an unremembered session, as
 * the device is the same; clearing the site's data makes it a new device. The API makes the id and the
 * typed client keeps it here; nothing else reads it.
 *
 *   <ApiProvider baseUrl={url} deviceIds={DEVICE_IDS}>
 */
export const DEVICE_IDS: DeviceIdStore = {
  read: () => {
    try {
      return globalThis.localStorage?.getItem(KEY) ?? null;
    } catch {
      return null;
    }
  },
  keep: (id) => {
    try {
      globalThis.localStorage?.setItem(KEY, id);
    } catch {
      // Storage refused (a private window's quota): the next sign-in is handed another id.
    }
  },
};
