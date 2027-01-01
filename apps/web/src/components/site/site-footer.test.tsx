import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { SiteFooter } from "./site-footer";
import { INSTAGRAM_URL } from "./site-links";
import { CLIENT_LINKS, COMPANY_LINKS, SERVICE_LINKS } from "./site-pages";

/** Every link of the footer, as [href, words], with no tags inside the words. */
function linksIn(html: string): (readonly [string, string])[] {
  return [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map(
    ([, href = "", words = ""]) => [href, words.replace(/<[^>]+>/g, "")] as const,
  );
}

describe("site footer (Main)", () => {
  const html = renderToStaticMarkup(<SiteFooter />);
  const links = linksIn(html);

  it("stands under a hairline, with no picture over it", () => {
    expect(html).toMatch(/^<footer class="[^"]*border-t[^"]*"/);
    expect(html).not.toContain("<img");
  });

  it("gives AMPM's line, then the services, the company and what a client looks for", () => {
    expect(html).toContain("Structure behind the celebration.");
    for (const { href, label } of [...SERVICE_LINKS, ...COMPANY_LINKS, ...CLIENT_LINKS])
      expect(links).toContainEqual([href, label]);
    expect(links).toContainEqual(["http://localhost:8082/sign-in", "Client login"]);
  });

  it("has the small print, the refund rule with it", () => {
    for (const link of [
      ["/privacy", "Privacy"],
      ["/terms", "Terms"],
      ["/refunds", "Refunds"],
    ])
      expect(links).toContainEqual(link);
  });

  it("leaves out what AMPM has not given: a number, an Instagram, weddings and articles", () => {
    expect(INSTAGRAM_URL).toBeNull();
    expect(html).not.toMatch(/Instagram|tel:|wa\.me|Our Work|Insights/);
  });

  it("closes with the copyright, in the year it is read", () => {
    vi.useFakeTimers({ now: new Date("2030-12-31T19:00:00.000Z") });
    // Already 2031 in India.
    const words = renderToStaticMarkup(<SiteFooter />).replace(/<[^>]*>/g, "");
    expect(words).toContain("© 2031 AMPM Management");
    vi.useRealTimers();
  });
});
