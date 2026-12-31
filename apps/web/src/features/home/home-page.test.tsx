import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PUBLIC_DESTINATIONS } from "@/features/destinations/destinations.fixtures";

import { HomePage } from "./home-page";

/** PUB-01 rendered as the server sends it: the board's words, the destinations and the links. */
describe("home page", () => {
  const html = renderToStaticMarkup(<HomePage destinations={PUBLIC_DESTINATIONS} />);

  it("opens with the hero heading, the page's one h1", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(/<h1 id="hero-heading"[^>]*>Weddings, planned end to end<\/h1>/);
  });

  it("sends the hero's actions to the demo request and the destinations", () => {
    expect(html).toMatch(/href="\/contact\?type=demo"[^>]*><span[^>]*>Request a demo<\/span>/);
    expect(html).toMatch(/href="\/destinations"[^>]*>Explore destinations<\/a>/);
  });

  it("shows the three stages in order with their links", () => {
    const stages = [
      ...html.matchAll(/<h3[^>]*>(Discover hotels|Hotel assistance|Complete management)</g),
    ];
    expect(stages.map((match) => match[1])).toEqual([
      "Discover hotels",
      "Hotel assistance",
      "Complete management",
    ]);
    expect(html).toContain('href="/how-it-works"');
  });

  it("shows the four functions, each named on its photograph", () => {
    const panels = [
      ...html.matchAll(
        /<li class="on-night[^"]*">.*?photos%2F(\w+)\.jpg.*?<h3[^>]*>([^<]+)<\/h3>/g,
      ),
    ];
    expect(panels.map(([, photo, name]) => [name, photo])).toEqual([
      ["Mehendi", "arches"],
      ["Haldi", "tree2"],
      ["Sangeet", "mandap2"],
      ["Wedding", "pavilion"],
    ]);
  });

  it("shows what AMPM promises with pictures of the product, each one image to a screen reader", () => {
    expect(html).toMatch(/<h2[^>]*>Dated, not guessed<\/h2>/);
    expect(html).toMatch(/<h2[^>]*>Nothing without your yes<\/h2>/);
    expect(html).toContain('role="img" aria-label="An example hotel in AMPM');
    expect(html).toContain('role="img" aria-label="An example design in AMPM');
  });

  it("shows the first six public destinations, each opening its page, and the link to all (D-241)", () => {
    for (const name of ["Coorg", "Goa", "Jaipur", "Kerala", "Mussoorie", "Rishikesh"])
      expect(html).toContain(`>${name}</h3>`);
    expect(html).not.toContain(">Udaipur</h3>");
    expect(html).toContain('href="/destinations/coorg"');
    expect(html).toContain(">All seven destinations</a>");
  });

  it("leaves the destinations out while none is public or the API cannot say", () => {
    for (const destinations of [[], null]) {
      const page = renderToStaticMarkup(<HomePage destinations={destinations} />);
      expect(page).not.toContain("Where we plan");
    }
  });

  it("publishes no wedding, family or quote until AMPM supplies its own", () => {
    expect(html).not.toMatch(/<blockquote|selected-work|Weddings we/);
  });

  it("claims no number of hotels, which only the catalogue can say", () => {
    expect(html).toContain("Hotels across India");
    expect(html).not.toMatch(/(\d|hundred|thousand)\+? hotels/i);
  });

  it("closes with the enquiry and the demo request", () => {
    expect(html).toContain('href="/contact"');
    expect(html).toContain("Send an enquiry");
  });

  it("promises WhatsApp only once there is a WhatsApp number to open", () => {
    expect(html).not.toContain("WhatsApp");
  });

  it("shows no prices anywhere (the site never quotes a rate)", () => {
    expect(html).not.toMatch(/₹|INR|lakh/);
  });
});
