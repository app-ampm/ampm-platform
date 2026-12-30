/**
 * Where a sign-in's token is kept on the web (D-231): `device` (a remembered device, or staff) in
 * localStorage, kept across browser restarts; `session` in sessionStorage, gone when the tab or browser
 * closes. Writing one clears the other, so a token is never in both. Every access is guarded: no
 * storage (private mode, server render) just means the token is not kept. Kept here it is good in this browser alone:
 * the API ties it to a cookie no page can read (D-473).
 *
 *   storeToken("ampm.accessToken", token, "session");
 */
export type TokenPersistence = "device" | "session";

function storages(): { readonly device?: Storage; readonly session?: Storage } {
  try {
    return { device: globalThis.localStorage, session: globalThis.sessionStorage };
  } catch {
    return {};
  }
}

/** The kept token: the session's first (the newer choice), then the device's. */
export async function readStoredToken(key: string): Promise<string | null> {
  try {
    const { device, session } = storages();
    return session?.getItem(key) ?? device?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

/** Keeps the token as chosen, or forgets it everywhere (`null`). */
export function storeToken(key: string, token: string | null, persistence: TokenPersistence): void {
  try {
    const { device, session } = storages();
    device?.removeItem(key);
    session?.removeItem(key);
    if (token === null) return;
    (persistence === "device" ? device : session)?.setItem(key, token);
  } catch {
    // No storage: the session just won't survive a refresh.
  }
}
