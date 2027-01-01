import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import SiteNotFound from "./(site)/not-found";
import NotFound, { metadata } from "./not-found";

/** Every address without a page lands here, inside the site's frame, which it draws itself. */
describe("not-found route", () => {
  it("is titled as the missing page, with its one line as the description", () => {
    expect(metadata.title).toBe("Page not found · AMPM");
    expect(metadata.description).toMatch(/^The address may have changed/);
  });

  it("says the page has moved on, as the page's one h1", () => {
    const html = renderToStaticMarkup(<NotFound />);
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(/<h1 [^>]*>This page has moved on.<\/h1>/);
  });

  it("keeps the site's frame: the top bar and the footer", () => {
    const html = renderToStaticMarkup(<NotFound />);
    expect(html).toContain("<header");
    expect(html).toContain("<footer");
  });

  it("is the page alone inside the site, whose layout draws the frame already", () => {
    const html = renderToStaticMarkup(<SiteNotFound />);
    expect(html).toContain("This page has moved on.");
    expect(html).not.toMatch(/<header|<footer|<main/);
  });

  it("leads back to the home page (the gold action) and on to AMPM", () => {
    const main = /<main[^>]*>([\s\S]*)<\/main>/.exec(renderToStaticMarkup(<NotFound />))?.[1] ?? "";
    const links = [...main.matchAll(/<a [^>]*href="([^"]+)"[^>]*>(.*?)<\/a>/g)].map((m) => [
      m[1],
      m[2]?.replace(/<[^>]+>/g, ""),
    ]);
    expect(links).toEqual([
      ["/", "Go to the homepage"],
      ["/contact", "Ask us"],
    ]);
  });
});
