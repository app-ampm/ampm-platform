import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AboutPage } from "./about-page";

/** PUB-05 as the server sends it: the board's words, nobody's name or portrait, and the ways in. */
describe("about page", () => {
  const html = renderToStaticMarkup(<AboutPage />);

  it("opens with the page's one h1 and what AMPM is", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(
      /<h1 [^>]*id="about-heading"[^>]*>Structure behind the celebration\.<\/h1>/,
    );
    expect(html).toContain("We treat a wedding the way an architect treats a building.");
  });

  it("gives the four disciplines in their order, then what AMPM keeps to", () => {
    const disciplines = [...html.matchAll(/<dt[^>]*>([^<]+)<\/dt>/g)].map((match) => match[1]);
    expect(disciplines).toEqual(["Strategy", "Property intelligence", "Hospitality", "Execution"]);
    const promises = [...html.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((match) => match[1]);
    expect(promises.slice(0, 3)).toEqual([
      "Rates carry a date",
      "Nothing without your yes",
      "Ready before it’s live",
    ]);
  });

  it("shows no portraits and no names while AMPM has given none", () => {
    expect(html).not.toMatch(/Portrait|people you’ll work with|Founder/);
  });

  it("closes with the enquiry and the demo", () => {
    expect(html).toMatch(/<section[^>]*aria-labelledby="about-cta-heading"/);
    expect(html).toMatch(/href="\/contact"[^>]*><span[^>]*>Request a consultation<\/span>/);
    expect(html).toMatch(/href="\/contact\?type=demo"[^>]*><span[^>]*>Open the free demo<\/span>/);
  });
});
