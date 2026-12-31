import { describe, expect, it } from "vitest";

import { KeyRing } from "./key-ring.js";
import { SecretBox } from "./secret-box.js";

const ONE = { number: 1, key: Buffer.alloc(32, 1) };
const TWO = { number: 2, key: Buffer.alloc(32, 2) };
const WORDS = "JBSWY3DPEHPK3PXP";

describe("SecretBox after the key was changed", () => {
  const before = new SecretBox(new KeyRing(ONE));
  const after = new SecretBox(new KeyRing(TWO, [ONE]));

  it("opens what the key before it sealed, and seals with the new one", () => {
    const old = before.seal(WORDS);
    expect(old).toMatch(/^v1\./);
    expect(after.open(old)).toBe(WORDS);
    const sealed = after.seal(WORDS);
    expect(sealed).toMatch(/^k2\./);
    expect(after.open(sealed)).toBe(WORDS);
  });

  it("marks what it seals, so that what another key sealed can be found", () => {
    expect([before.mark, after.mark]).toEqual(["v1.", "k2."]);
    expect(after.seal(WORDS).startsWith(after.mark)).toBe(true);
    // Another key's number must not pass for this one's: 20 is not 2.
    const twenty = new SecretBox(new KeyRing({ number: 20, key: TWO.key }));
    expect(twenty.seal(WORDS).startsWith(after.mark)).toBe(false);
  });

  it("names the key that is missing, and never the value", () => {
    const sealed = after.seal(WORDS);
    expect(() => before.open(sealed)).toThrow("sealed with key 2, which is not at hand");
    const alone = new SecretBox(new KeyRing(TWO));
    expect(() => alone.open(before.seal(WORDS))).toThrow("sealed with key 1, which is not at hand");
  });

  it("refuses a value whose number was changed", () => {
    const both = new SecretBox(new KeyRing(TWO, [ONE]));
    const sealed = both.seal(WORDS);
    expect(() => both.open(sealed.replace(/^k2\./, "v1."))).toThrow();
    for (const odd of ["", "k0.AAAA", "k02.AAAA", "x1.AAAA", "k2.", WORDS]) {
      expect(() => both.open(odd), odd).toThrow("unknown secret format");
    }
  });
});
