import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SERVICE_LINKS } from "@/components/site/site-pages";

import { SERVICES, SERVICE_IDS } from "./expertise-content";
import { ExpertisePage } from "./expertise-page";

/** PUB-03 as the server sends it (AsExpertise). */
describe("expertise page", () => {
  const html = renderToStaticMarkup(<ExpertisePage />);

  it("opens with the page's one h1", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(/<h1 [^>]*id="expertise-heading"[^>]*>Five services, one plan\.<\/h1>/);
  });

  it("gives every service its own place, named by its heading and reached from the row under the opening", () => {
    for (const { key, name } of Object.values(SERVICES)) {
      const id = SERVICE_IDS[key];
      expect(html).toContain(`<section id="${id}" aria-labelledby="${id}-heading"`);
      expect(html).toMatch(new RegExp(`<h2 [^>]*id="${id}-heading"[^>]*>${name}</h2>`));
      expect(html).toContain(`href="#${id}"`);
    }
  });

  it("is where the footer's service links lead", () => {
    for (const { href } of SERVICE_LINKS.filter((link) => link.href.includes("#")))
      expect(html).toContain(`id="${href.split("#")[1]}"`);
  });

  it("says which service each of its links is about", () => {
    expect(html.match(/Discuss this service<span class="sr-only">: /g)).toHaveLength(5);
  });
});
