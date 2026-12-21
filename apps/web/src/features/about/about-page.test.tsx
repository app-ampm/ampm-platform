import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AboutPage } from "./about-page";

/** PUB-05 as the server sends it: the board's words, the team by role (no names) and the two ways in. */
describe("about page", () => {
  const html = renderToStaticMarkup(<AboutPage />);

  it("opens with the page's one h1 and the story", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(
      /<h1 [^>]*id="about-heading"[^>]*>One team, from the first call to the last departure<\/h1>/,
    );
    expect(html).toContain("We started with hotels");
  });

  it("states the three principles in order", () => {
    const titles = [
      ...html.matchAll(
        /<h2[^>]*>(Dated, not guessed|Nothing without your yes|Ready before it’s live)</g,
      ),
    ].map((match) => match[1]);
    expect(titles).toEqual([
      "Dated, not guessed",
      "Nothing without your yes",
      "Ready before it’s live",
    ]);
  });

  it("shows the team as four roles, with no portraits and no names", () => {
    expect(html).not.toContain("Portrait");
    const roles = [...html.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((match) => match[1]);
    expect(roles).toEqual(["Founder", "Hotel team", "Production", "Guests and hospitality"]);
  });

  it("closes with the demo request and the enquiry", () => {
    expect(html).toMatch(/<section[^>]*aria-labelledby="about-cta-heading"/);
    expect(html).toMatch(/href="\/contact\?type=demo"[^>]*><span[^>]*>Request a demo<\/span>/);
    expect(html).toMatch(/href="\/contact"[^>]*><span[^>]*>Send an enquiry<\/span>/);
  });
});
