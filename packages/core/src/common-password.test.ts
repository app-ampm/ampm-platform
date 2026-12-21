import { describe, expect, it } from "vitest";

import { isCommonPassword } from "./common-password";

describe("isCommonPassword", () => {
  it.each([
    "password12345",
    "Password@123",
    "P@ssw0rd2026",
    "passwordpassword",
    "Welcome@2026",
    "admin@ampm123",
    "123456789012",
    "987654321098",
    "qwertyuiop12",
    "1qaz2wsx3edc",
    "abcdefghijkl",
    "aaaaaaaaaaaa",
    "ababababababab",
  ])("refuses %s", (password) => {
    expect(isCommonPassword(password)).toBe(true);
  });

  it.each([
    "lantern river mango",
    "a long enough passphrase",
    "my password is a mango",
    "lantern river",
    "93!82#47@15k",
    "Tz8$kLm2#vQ9",
    "कमल नदी दीपक आम",
  ])("accepts %s", (password) => {
    expect(isCommonPassword(password)).toBe(false);
  });

  it("answers at once for the longest password allowed", () => {
    expect(isCommonPassword("password".repeat(16))).toBe(true);
  });
});
