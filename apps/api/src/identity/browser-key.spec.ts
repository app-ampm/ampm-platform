import { describe, expect, it } from "vitest";

import {
  BROWSER_KEY_COOKIE,
  browserKeyCookie,
  browserKeyOf,
  browserMark,
  isFromBrowser,
  requireSameBrowser,
} from "./browser-key.js";

const KEY = "k".repeat(43);

describe("a browser's key", () => {
  it("is read among other cookies, and only when it looks like one", () => {
    expect(browserKeyOf({ cookie: `a=1; ${BROWSER_KEY_COOKIE}=${KEY}; b=2` })).toBe(KEY);
    expect(browserKeyOf({ cookie: `${BROWSER_KEY_COOKIE}=short` })).toBeNull();
    expect(browserKeyOf({ cookie: `x${BROWSER_KEY_COOKIE}=${KEY}` })).toBeNull();
    expect(browserKeyOf({ cookie: "nonsense" })).toBeNull();
    expect(browserKeyOf({})).toBeNull();
  });

  it("is made anew for a browser without one, and kept by one that has it", () => {
    expect(browserKeyCookie(KEY)).toContain(`${BROWSER_KEY_COOKIE}=${KEY};`);
    const [first, second] = [browserKeyCookie(null), browserKeyCookie(null)];
    expect(first).not.toBe(second);
    expect(browserKeyOf({ cookie: first })).toHaveLength(43);
  });

  it("is only for browsers, which say who they are", () => {
    expect(isFromBrowser({ origin: "https://app.example.com" })).toBe(true);
    expect(isFromBrowser({ "sec-fetch-site": "same-origin" })).toBe(true);
    expect(isFromBrowser({ "user-agent": "AMPM/1" })).toBe(false);
  });

  it("lets a token through where it was made, and one that was made for no browser anywhere", () => {
    const made = { browserMark: browserMark(KEY) };
    const cookie = `${BROWSER_KEY_COOKIE}=${KEY}`;
    expect(() => requireSameBrowser(made, { cookie })).not.toThrow();
    expect(() => requireSameBrowser({ browserMark: null }, {})).not.toThrow();
    for (const headers of [{}, { cookie: `${BROWSER_KEY_COOKIE}=${"z".repeat(43)}` }])
      expect(() => requireSameBrowser(made, headers)).toThrow(
        expect.objectContaining({ code: "unauthenticated" }),
      );
  });
});
