import { describe, expect, it } from "vitest";

import { analyticsSetup } from "./analytics-setup";

const UMAMI = {
  ANALYTICS_PROVIDER: "umami",
  ANALYTICS_SCRIPT_URL: "https://stats.example.com/script.js",
  ANALYTICS_SITE_ID: "4f1c2a9e-0000-4000-8000-000000000001",
} as const;

describe("the visit counter's setup (D-243)", () => {
  it("is off by default", () => {
    expect(analyticsSetup({ ANALYTICS_PROVIDER: "off" })).toBeNull();
    expect(analyticsSetup({ ...UMAMI, ANALYTICS_PROVIDER: "off" })).toBeNull();
  });

  it("stays off while the switch is only half set", () => {
    expect(analyticsSetup({ ...UMAMI, ANALYTICS_SCRIPT_URL: undefined })).toBeNull();
    expect(analyticsSetup({ ...UMAMI, ANALYTICS_SITE_ID: undefined })).toBeNull();
  });

  it("names the tool, its script, the site's id and the origin the CSP allows", () => {
    expect(analyticsSetup(UMAMI)).toEqual({
      provider: "umami",
      scriptUrl: "https://stats.example.com/script.js",
      siteId: "4f1c2a9e-0000-4000-8000-000000000001",
      origin: "https://stats.example.com",
    });
    expect(
      analyticsSetup({
        ANALYTICS_PROVIDER: "plausible",
        ANALYTICS_SCRIPT_URL: "https://plausible.io/js/script.js",
        ANALYTICS_SITE_ID: "site.ampmverse.com",
      })?.origin,
    ).toBe("https://plausible.io");
  });

  it("loads a script over https, or over http only from this machine", () => {
    expect(
      analyticsSetup({ ...UMAMI, ANALYTICS_SCRIPT_URL: "http://stats.example.com/script.js" }),
    ).toBeNull();
    expect(
      analyticsSetup({ ...UMAMI, ANALYTICS_SCRIPT_URL: "http://localhost:3999/script.js" })?.origin,
    ).toBe("http://localhost:3999");
  });
});
