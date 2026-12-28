import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { isFirstOpening } from "./first-opening.native";
import type { TokenPersistence } from "./token-store.web";

export type { TokenPersistence } from "./token-store.web";

/** Read only while the phone is unlocked, and never carried to another phone by a backup. */
const HERE_ONLY = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

/**
 * Where a sign-in's token is kept on a phone or tablet (D-231): `device` (a remembered device, or staff)
 * in the platform's secure store (Keychain, Keystore), kept across app restarts; `session` nowhere, so it
 * lives in memory until the app quits. Writing either first forgets any kept token. An iPhone's Keychain outlives the
 * app, so what it holds from before the app was deleted is forgotten when a new one first opens.
 *
 *   storeToken("ampm.accessToken", token, "device");
 */
export async function readStoredToken(key: string): Promise<string | null> {
  try {
    if (Platform.OS === "ios" && isFirstOpening()) {
      await SecureStore.deleteItemAsync(key);
      return null;
    }
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

let last: Promise<void> = Promise.resolve();

/** Keeps the token as chosen, or forgets it (`null`), one after another. The secure store is asynchronous; nothing waits. */
export function storeToken(key: string, token: string | null, persistence: TokenPersistence): void {
  const write = async (): Promise<void> => {
    await SecureStore.deleteItemAsync(key);
    if (token === null || persistence !== "device") return;
    await SecureStore.setItemAsync(key, token, HERE_ONLY);
  };
  last = last.then(write).catch(() => undefined);
}
