import { describe, expect, it } from "vitest";

import { keysStandingWords } from "./keys-standing.words.js";
import type { KeysStanding, OlderKey } from "./seal-again.js";

/* What the server's keeper reads after a key was changed (D-480). */

const standing: KeysStanding = {
  keyInUse: 3,
  authenticators: 1,
  providerKeys: 2,
  unreadable: 0,
  olderKeys: [],
};
const older: OlderKey = { number: 1, isAtHand: true, recoveryCodes: 0, guestLinks: 0 };
const lines = (olderKeys: readonly OlderKey[], unreadable = 0) =>
  keysStandingWords({ ...standing, olderKeys, unreadable })
    .trimEnd()
    .split("\n")
    .slice(2);

describe("keysStandingWords", () => {
  it("says which key is in use and what was sealed again", () => {
    expect(keysStandingWords(standing)).toBe(
      "Key 3 is in use.\nSealed again with it just now: 1 authenticator and 2 providers' keys.\n",
    );
  });

  it("says which older key must stay, and which can go", () => {
    const needed = { ...older, number: 2, recoveryCodes: 1, guestLinks: 12 };
    expect(lines([older, needed])).toEqual([
      "Nothing hangs on key 1 any more. Take it out once no backup is older than the change.",
      "Key 2 is still needed, for 1 recovery code and 12 guest links. Leave it in the settings.",
    ]);
  });

  it("says when a key was taken out too early, and when something can't be opened", () => {
    const [gone, lost] = lines([{ ...older, isAtHand: false, recoveryCodes: 8 }], 1);
    expect(gone).toBe("Key 1 is gone, and with it 8 recovery codes, which open nothing now.");
    expect(lost).toMatch(/^1 sealed value can't be opened/);
  });
});
