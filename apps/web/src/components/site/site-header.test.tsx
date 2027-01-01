import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SiteHeader } from "./site-header";

/**
 * The top bar (Main, AwMain) rendered to static markup, as the server sends it: every link's destination and the phone
 * menu's closed state. Opening the menu is browser behaviour (e2e/site-pages.spec.ts).
 */
function hrefsIn(html: string): string[] {
  return [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1] ?? "");
}

describe("site header", () => {
  const html = renderToStaticMarkup(<SiteHeader />);
  const nav = /<nav aria-label="Main".*?<\/nav>/.exec(html)?.[0] ?? "";

  it("links the pages in the board's order, without those that have nothing real to show yet", () => {
    const pages = hrefsIn(nav).filter((href) => href !== "/");
    expect(pages.slice(0, 5)).toEqual([
      "/about",
      "/hotel-consultancy",
      "/expertise",
      "/destinations",
      "/ampmverse",
    ]);
    expect(html).not.toMatch(/\/our-work|\/insights/);
  });

  it("opens client login on the portal's sign-in (NEXT_PUBLIC_PORTAL_URL, local by default)", () => {
    expect(html).toContain('href="http://localhost:8082/sign-in"');
    expect(html).toContain(">Client login<");
  });

  it("has the free demo at every width, and one way to start a conversation", () => {
    expect(html).toContain('href="/contact?type=demo"');
    expect(html).toContain(">Free demo<");
    expect(html).toMatch(/href="\/contact"[^>]*><span[^>]*>Start a conversation<\/span>/);
  });

  it("links the wordmark home", () => {
    expect(html).toMatch(/<a(?=[^>]*aria-label="AMPM Management, home")(?=[^>]*href="\/")/);
  });

  it("names the navigation and renders the phone menu closed", () => {
    expect(nav).not.toBe("");
    expect(html).toMatch(/<button[^>]*aria-expanded="false"[^>]*aria-controls="site-menu"/);
    // The panel is portalled in the browser only, never in the server markup.
    expect(html).not.toContain('role="dialog"');
  });
});
