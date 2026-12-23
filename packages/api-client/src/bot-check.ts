import {
  botCheckChallenge,
  type BotCheckChallenge,
  type BotCheckChallengeRequest,
} from "@ampm/core";

import type { ApiClient } from "./client";

/**
 * Asks the API for AMPM's own challenge (D-334), which a public form solves when Turnstile fails. A plain
 * call rather than a hook: the check asks for one by itself, not when a page draws.
 *
 * @example
 * const api = useApiClient();
 * const challenge = await requestBotChallenge(api, { action: "hf_code", reason: "300010" });
 */
export function requestBotChallenge(
  api: Pick<ApiClient, "request">,
  body: BotCheckChallengeRequest,
): Promise<BotCheckChallenge> {
  return api.request("/bot-check/challenge", { method: "POST", body, schema: botCheckChallenge });
}
