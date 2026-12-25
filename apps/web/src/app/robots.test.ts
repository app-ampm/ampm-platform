import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

async function robotsWith(indexing: string | undefined) {
  if (indexing !== undefined) vi.stubEnv("SITE_INDEXING", indexing);
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://site.example");
  const { default: robots } = await import("./robots");
  return robots();
}

describe("robots.txt (D-241)", () => {
  it("closes the whole site to crawlers until indexing is switched on", async () => {
    expect(await robotsWith(undefined)).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });

  it("opens the site, keeps the private pages out and points to the sitemap once it is on", async () => {
    expect(await robotsWith("on")).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/hotel-form", "/rsvp"] },
      sitemap: "https://site.example/sitemap.xml",
    });
  });
});
