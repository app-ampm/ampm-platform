import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SERVICES } from "./services-content";
import { ServicesPage } from "./services-page";

/** Text as React writes it into HTML (apostrophes and ampersands escaped). */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

/** PUB-03 rendered as the server sends it: the board's four services, their tags and their links. */
describe("services page", () => {
  const html = renderToStaticMarkup(<ServicesPage />);

  it("opens with the page's one h1", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(/<h1 [^>]*id="services-heading"[^>]*>What we take off your hands<\/h1>/);
  });

  it("shows the four services in order, then the closing question", () => {
    const titles = [...html.matchAll(/<h2[^>]*>([^<]+)<\/h2>/g)].map((match) => match[1]);
    expect(titles).toEqual([
      "Hotel assistance",
      "Design and décor",
      "Vendor coordination",
      "Complete management",
      "Not sure which you need?",
    ]);
    for (const service of SERVICES) {
      expect(html).toContain(`>${escapeHtml(service.description)}</p>`);
      for (const tag of service.tags) expect(html).toContain(`>${escapeHtml(tag)}</li>`);
    }
  });

  it("sends each service to the enquiry form, naming it for a screen reader", () => {
    for (const { title } of SERVICES)
      expect(html).toMatch(
        new RegExp(
          `<a [^>]*href="/contact"[^>]*><span[^>]*>Ask about this<span class="sr-only">: ${title}</span>`,
        ),
      );
  });

  it("stands each service on its own ground, every second photograph on the right from 1024", () => {
    const bands = [...html.matchAll(/<li class="([^"]*on-(\w+) bg-surface[^"]*)">/g)];
    expect(bands.map((match) => match[2])).toEqual(SERVICES.map((service) => service.ground));
    const isOnRight = bands.map((match) => match[1]?.split(" ").includes("lg:flex-row-reverse"));
    expect(isOnRight).toEqual([false, true, false, true]);
    const bodies = html.split(/<li class="[^"]*on-\w+ bg-surface/).slice(1);
    expect(bodies.map((body) => /photos%2F(\w+)\.jpg/.exec(body)?.[1])).toEqual([
      "book",
      "mandap2",
      "pavilion2",
      "tree",
    ]);
  });

  it("closes with the demo request, starting from hotel discovery", () => {
    expect(html).toContain("Start with hotel discovery. Everything else can follow.");
    expect(html).toMatch(/href="\/contact\?type=demo"[^>]*><span[^>]*>Request a demo<\/span>/);
  });
});
