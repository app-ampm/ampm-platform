import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

import { middleware } from "./middleware.js";

// The counter switched on (D-243); middleware.test.ts covers the default, off.
vi.mock("./features/analytics/analytics", () => ({
  analytics: {
    provider: "umami",
    scriptUrl: "https://stats.example.com/script.js",
    siteId: "site-1",
    origin: "https://stats.example.com",
  },
}));

function directive(response: Response, name: string): string {
  const csp = response.headers.get("content-security-policy") ?? "";
  return (
    csp
      .split(";")
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name} `)) ?? ""
  );
}

describe("the CSP while the visit counter is on (D-243)", () => {
  it("lets the marketing pages load the counter's script and report a visit", () => {
    const response = middleware(new NextRequest("https://app.example/how-it-works"));
    expect(directive(response, "script-src")).toMatch(/ https:\/\/stats\.example\.com$/);
    expect(directive(response, "connect-src")).toBe(
      "connect-src 'self' http://localhost:3900 https://stats.example.com",
    );
  });

  it.each(["/hotel-form/overview", "/rsvp"])("never lets the counter run on %s", (path) => {
    const response = middleware(new NextRequest(`https://app.example${path}`));
    const csp = response.headers.get("content-security-policy") ?? "";
    expect(csp).not.toContain("stats.example.com");
  });
});
