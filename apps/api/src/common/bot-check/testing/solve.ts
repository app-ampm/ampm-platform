import { createHash } from "node:crypto";

import { leadingZeroBits, ownCheckInput, ownCheckToken, type BotCheckChallenge } from "@ampm/core";

/**
 * Solves a challenge as the website does, for the tests: the token to send as `botToken`.
 *
 * @example
 * await ownCheck.verify(solve(ownCheck.issue({})), { remoteIp: undefined });
 */
export function solve({ challenge, bits }: BotCheckChallenge): string {
  for (let answer = 0; ; answer += 1) {
    const hash = createHash("sha256").update(ownCheckInput(challenge, answer)).digest();
    if (leadingZeroBits(hash) >= bits) return ownCheckToken(challenge, answer);
  }
}
