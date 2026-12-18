import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AnalyticsScript } from "./analytics-script";

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-nonce": "test-nonce" }),
}));

async function markup(setup: Parameters<typeof AnalyticsScript>[0]["setup"]): Promise<string> {
  return renderToStaticMarkup(await AnalyticsScript({ setup }));
}

describe("the visit counter's script (D-243)", () => {
  it("loads Umami with the request's nonce, the site's id and do-not-track respected", async () => {
    const html = await markup({
      provider: "umami",
      scriptUrl: "https://stats.example.com/script.js",
      siteId: "site-1",
      origin: "https://stats.example.com",
    });
    expect(html).toContain('src="https://stats.example.com/script.js"');
    expect(html).toContain('nonce="test-nonce"');
    expect(html).toContain('data-website-id="site-1"');
    expect(html).toContain('data-do-not-track="true"');
  });

  it("names the site's domain to Plausible", async () => {
    const html = await markup({
      provider: "plausible",
      scriptUrl: "https://plausible.io/js/script.js",
      siteId: "site.ampmverse.com",
      origin: "https://plausible.io",
    });
    expect(html).toContain('data-domain="site.ampmverse.com"');
    expect(html).not.toContain("data-website-id");
  });
});
