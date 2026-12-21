import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SiteFooter } from "./site-footer";
import { INSTAGRAM_URL } from "./site-links";

/** The links of the navigation landmark opened by `opening`, as [href, words]. */
function linksIn(html: string, opening: string): (string | undefined)[][] {
  const start = html.indexOf(opening);
  const nav = html.slice(start, html.indexOf("</nav>", start));
  return [...nav.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((m) => [m[1], m[2]]);
}

const PAGES = [
  ["/how-it-works", "How it works"],
  ["/destinations", "Destinations"],
  ["/services", "Services"],
  ["/about", "About"],
];
const SMALL_PRINT = [
  ["/privacy", "Privacy notice"],
  ["/terms", "Terms"],
  ["/refunds", "Refunds"],
];
const SIGN_IN = ["http://localhost:8082/sign-in", "Client sign-in"];

describe("site footer (Web-Home, WebM-Home)", () => {
  const html = renderToStaticMarkup(<SiteFooter />);

  it("hangs under the garland, which is decoration", () => {
    expect(html).toMatch(/<img[^>]*src="\/art\/toran.svg"/);
    expect(html).toMatch(/<img[^>]*src="\/art\/toran-wide.svg"/);
    expect(html.match(/<img[^>]*alt=""/g)).toHaveLength(2);
  });

  it("gives AMPM's line, the pages, and signing in with the small print from a tablet", () => {
    expect(html).toContain("Destination weddings in India, planned and run by one team.");
    expect(linksIn(html, '<nav aria-labelledby="footer-explore"')).toEqual([
      ...PAGES,
      ["/contact", "Contact"],
    ]);
    expect(linksIn(html, '<nav aria-labelledby="footer-small-print"')).toEqual([
      SIGN_IN,
      ...SMALL_PRINT,
    ]);
  });

  it("leads the Contact column to the enquiry while AMPM's channels have no address", () => {
    expect(linksIn(html, '<nav aria-labelledby="footer-contact"')).toEqual([
      ["/contact", "Send an enquiry"],
    ]);
  });

  it("lists the pages, the enquiry and signing in on a phone, where the bar hides them", () => {
    expect(linksIn(html, '<nav aria-label="Site"')).toEqual([
      ...PAGES,
      ["/contact", "Send an enquiry"],
      SIGN_IN,
    ]);
    expect(linksIn(html, '<nav aria-label="Small print"')).toEqual(SMALL_PRINT);
  });

  it("leaves Instagram out until its address is known", () => {
    expect(INSTAGRAM_URL).toBeNull();
    expect(html).not.toContain("Instagram");
  });

  it("closes with the copyright", () => {
    expect(html).toContain("© 2026 AMPM");
  });
});
