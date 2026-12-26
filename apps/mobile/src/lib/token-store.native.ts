import * as SecureStore from "expo-secure-store";

import type { TokenPersistence } from "./token-store.web";

export type { TokenPersistence } from "./token-store.web";

/**
 * Where a sign-in's token is kept on a phone or tablet (D-231): `device` (a remembered device, or staff)
 * in the platform's secure store (Keychain, Keystore), kept across app restarts; `session` nowhere, so it
 * lives in memory until the app quits. Writing either first forgets any kept token.
 *
 *   storeToken("ampm.accessToken", token, "device");
 */
export async function readStoredToken(key: string): Promise<string | null> {
  try {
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
    if (token !== null && persistence === "device") await SecureStore.setItemAsync(key, token);
  };
  last = last.then(write).catch(() => undefined);
}
