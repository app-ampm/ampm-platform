import { afterEach, describe, expect, it, vi } from "vitest";

import { PUBLIC_DESTINATIONS } from "@/features/destinations/destinations.fixtures";

const fetchPublicDestinations = vi.fn();
vi.mock("@/features/destinations/public-destinations", () => ({
  fetchPublicDestinations: () => fetchPublicDestinations(),
}));

afterEach(() => fetchPublicDestinations.mockReset());

describe("sitemap.xml (D-241)", () => {
  it("lists the site's pages and a page per public destination", async () => {
    fetchPublicDestinations.mockResolvedValue(PUBLIC_DESTINATIONS.slice(0, 2));
    const { default: sitemap, SITE_PAGES } = await import("./sitemap");
    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls).toHaveLength(SITE_PAGES.length + 2);
    expect(urls).toContain("http://localhost:3417/");
    expect(urls).toContain("http://localhost:3417/how-it-works");
    expect(urls).toContain("http://localhost:3417/hotel-consultancy");
    // Its address before the Dusk look, which now leads to /expertise.
    expect(urls).not.toContain("http://localhost:3417/services");
    // Nothing real to show there yet, so search engines are not sent there.
    expect(urls.some((url) => /our-work|insights/.test(url))).toBe(false);
    expect(urls.slice(-2)).toEqual([
      "http://localhost:3417/destinations/coorg",
      "http://localhost:3417/destinations/goa",
    ]);
    expect(urls.some((url) => url.includes("hotel-form") || url.includes("access-help"))).toBe(
      false,
    );
  });

  it("keeps the site's pages when the destinations cannot be read", async () => {
    fetchPublicDestinations.mockResolvedValue(null);
    const { default: sitemap, SITE_PAGES } = await import("./sitemap");
    expect(await sitemap()).toHaveLength(SITE_PAGES.length);
  });
});
