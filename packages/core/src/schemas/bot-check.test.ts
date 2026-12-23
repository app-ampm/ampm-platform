import { describe, expect, it } from "vitest";

import {
  botCheckChallengeRequest,
  leadingZeroBits,
  OWN_CHECK_PREFIX,
  ownCheckInput,
  ownCheckToken,
} from "./bot-check";

describe("AMPM's own check (D-334)", () => {
  it("carries the answer as the text that was hashed, marked as AMPM's own", () => {
    expect(ownCheckToken("abc.sig", 7)).toBe(`${OWN_CHECK_PREFIX}${ownCheckInput("abc.sig", 7)}`);
  });

  it("counts a hash's leading zero bits, across bytes", () => {
    expect(leadingZeroBits(new Uint8Array([0b1000_0000, 0]))).toBe(0);
    expect(leadingZeroBits(new Uint8Array([0b0000_0001]))).toBe(7);
    expect(leadingZeroBits(new Uint8Array([0, 0b0001_0000]))).toBe(11);
    expect(leadingZeroBits(new Uint8Array([0, 0]))).toBe(16);
  });

  it("takes only short codes, and nothing else, with a request", () => {
    expect(botCheckChallengeRequest.safeParse({}).success).toBe(true);
    expect(
      botCheckChallengeRequest.safeParse({ action: "hf_code", reason: "300010" }).success,
    ).toBe(true);
    for (const refused of [{ action: "a b" }, { reason: "x".repeat(33) }, { name: "Asha" }])
      expect(botCheckChallengeRequest.safeParse(refused).success).toBe(false);
  });
});
