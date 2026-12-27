import { z } from "zod";

import type { Env } from "../../env.js";

/*
 * Expo's own API, which keeps AMPM's app: its builds and the updates sent to phones (D-348). Asked with the access token of
 * the Developer page; the same token sends the notifications to phones (D-245).
 */

const EXPO_API_URL = "https://api.expo.dev/graphql";
const TIMEOUT_MS = 10_000;

/** AMPM's app on Expo, and the channel its installed apps listen to (apps/mobile/eas.json). */
export const EXPO_PROJECT = "@appampms-team/ampm";
export const EXPO_CHANNEL = "preview";

/** The token, or null while there is none. */
export const expoToken = (env: Pick<Env, "EXPO_ACCESS_TOKEN">): string | null =>
  env.EXPO_ACCESS_TOKEN ?? null;

export type ExpoAnswer =
  | { readonly state: "known"; readonly data: unknown }
  | { readonly state: "no_key" | "key_refused" | "no_answer" };

const answerBody = z.object({
  data: z.unknown(),
  errors: z.array(z.object({ message: z.string() })).optional(),
});

/** Expo says so in words when a token is not good, or is not of this project. */
const IS_REFUSAL = /unauthori[sz]ed|not authori[sz]ed|permission|bearer|token|does not exist/i;

/**
 * One read of Expo's API. It throws nothing: without a token, with one that is refused, or without an answer, it says
 * which, and the page says that instead of guessing.
 *
 * @example
 * const answer = await askExpo(token, "query($name: String!) { app { byFullName(fullName: $name) { id } } }", { name });
 */
export async function askExpo(
  token: string | null,
  query: string,
  variables: Readonly<Record<string, unknown>>,
  fetchFn: typeof fetch = fetch,
): Promise<ExpoAnswer> {
  if (!token) return { state: "no_key" };
  try {
    const response = await fetchFn(EXPO_API_URL, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify({ query, variables }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 401 || response.status === 403) return { state: "key_refused" };
    const answer = answerBody.safeParse(await response.json());
    if (!answer.success) return { state: "no_answer" };
    const [wrong] = answer.data.errors ?? [];
    if (wrong) return { state: IS_REFUSAL.test(wrong.message) ? "key_refused" : "no_answer" };
    return response.ok ? { state: "known", data: answer.data.data } : { state: "no_answer" };
  } catch {
    return { state: "no_answer" };
  }
}
