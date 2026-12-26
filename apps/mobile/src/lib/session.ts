import { useSyncExternalStore } from "react";

import { DAY_KEEPER } from "./day-store/keeper";
import { env } from "./env";
import { readStoredToken, storeToken, type TokenPersistence } from "./token-store";

export type { TokenPersistence } from "./token-store";

/** Who signs people in, fixed at build time. Either way the API mints the token and it is held here. */
const provider = env.EXPO_PUBLIC_IDENTITY_PROVIDER;

/**
 * The access token sent as the Bearer on every API request, and the signed-in flag the entry gate and
 * navigation read:
 *
 * - `local` (dev-login): an in-memory token the dev sign-in screen sets. A development build seeds it from
 *   the env token; production never carries one (`__DEV__` is false, so the minifier drops the read, and
 *   the API refuses local tokens anyway — security.md).
 * - `ampm` (AMPM's own sign-in, D-142): the token the API minted after the password and the
 *   authenticator code, held the same way under its own storage key, never seeded from the env.
 */
let localToken: string | null =
  provider === "local" && __DEV__ ? (env.EXPO_PUBLIC_DEV_ACCESS_TOKEN ?? null) : null;

/** The components rendering from the session (`useIsSignedIn`), told each time it changes. */
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

function isSignedIn(): boolean {
  return localToken !== null;
}

/** The token the typed client attaches to each request (via `getAccessToken` on the ApiProvider). */
export function getAccessToken(): string | null {
  return localToken;
}

/**
 * Where the token is kept so a refresh or a restart keeps the session (token-store, D-231). Each provider
 * has its own key, so a stale dev-login token can never be sent as the session of an AMPM sign-in build,
 * or the reverse.
 */
const TOKEN_KEY = provider === "ampm" ? "ampm.accessToken" : "ampm.devToken";

/**
 * Store the access token a sign-in was granted, or clear it (`null`) on sign-out or when the API refuses
 * it. `persistence` says how long the device keeps it: `device` (the default: staff, activation, and a
 * client who ticked "Remember this device") across restarts; `session` only until the browser or the
 * app closes (D-231). Whoever signs in or out, what the phone kept for the one before goes (D-412).
 *
 *   setAccessToken(grant.accessToken, rememberDevice ? "device" : "session");
 */
export function setAccessToken(
  token: string | null,
  persistence: TokenPersistence = "device",
): void {
  localToken = token;
  void DAY_KEEPER?.forget();
  storeToken(TOKEN_KEY, token, persistence);
  emit();
}

/**
 * Restores a kept token so a refresh or a restart keeps the session. The root layout awaits it before
 * drawing the first screen, so the entry route never sends a signed-in person to sign-in. A token already
 * held (the dev env token) wins.
 */
export async function restoreLocalSession(): Promise<void> {
  if (localToken !== null) return;
  const token = await readStoredToken(TOKEN_KEY);
  if (token === null || localToken !== null) return;
  localToken = token;
  emit();
}

/**
 * Whether a session is held, for a component that renders from it: the entry route sends a visitor to
 * sign-in or the workspace, and the navigation asks `/me` only with a session. A subscription, never a
 * read of the token during render: the React Compiler (app.json) keeps such a read at its first value for
 * the component's life, and nothing would render the component again when signing in or out changes it.
 *
 *   const hasSession = useIsSignedIn();
 *   const me = useMe({ enabled: hasSession });
 */
export function useIsSignedIn(): boolean {
  return useSyncExternalStore(subscribe, isSignedIn, isSignedIn);
}
