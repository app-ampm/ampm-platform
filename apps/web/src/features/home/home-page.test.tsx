import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PUBLIC_DESTINATIONS } from "@/features/destinations/destinations.fixtures";

import { HomePage } from "./home-page";

/** PUB-01 rendered as the server sends it: the board's words (Main), the destinations and the links. */
describe("home page", () => {
  const html = renderToStaticMarkup(<HomePage destinations={PUBLIC_DESTINATIONS} />);

  it("opens with the hero heading, the page's one h1", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    const title = /<h1 [^>]*id="hero-heading"[^>]*>(.*?)<\/h1>/.exec(html)?.[1] ?? "";
    expect(title.replace(/<[^>]*>/g, "")).toBe("Beyond Planning. Into Architecture.");
  });

  it("sends the hero's actions to who AMPM is and to the hotel consultancy", () => {
    expect(html).toMatch(/href="\/about"[^>]*><span[^>]*>Discover AMPM<\/span>/);
    expect(html).toMatch(/href="\/hotel-consultancy"[^>]*><span[^>]*>Explore hotel consultancy</);
  });

  it("leads each of the six services to its own part of the site", () => {
    for (const href of [
      "/hotel-consultancy",
      "/expertise#wedding-architecture",
      "/expertise#destination-wedding-management",
      "/expertise#hospitality-management",
      "/expertise#wedding-consultancy",
      "/expertise#vendor-governance",
    ])
      expect(html).toContain(`href="${href}"`);
  });

  it("shows the platform with a picture of itself, said to be an example", () => {
    expect(html).toMatch(/href="\/ampmverse"[^>]*><span[^>]*>Explore AMPMverse<\/span>/);
    expect(html).toMatch(/href="http:\/\/localhost:8082\/sign-in"[^>]*><span[^>]*>Client login</);
  });

  it("shows the first four public destinations, each opening its page, and the way to all (D-241)", () => {
    for (const slug of ["coorg", "goa", "jaipur", "kerala"])
      expect(html).toContain(`href="/destinations/${slug}"`);
    expect(html).not.toContain('href="/destinations/udaipur"');
    expect(html).toMatch(/href="\/destinations"[^>]*>Explore destinations<\/a>/);
  });

  it("fills the row of places whatever number there is of them", () => {
    for (const count of [1, 2, 3, 4]) {
      const destinations = PUBLIC_DESTINATIONS.slice(0, count);
      const page = renderToStaticMarkup(<HomePage destinations={destinations} />);
      const list = /<ul class="[^"]*lg:grid-cols-(\d)[^"]*">.*?<\/ul>/.exec(page);
      const tiles = [...(list?.[0] ?? "").matchAll(/<li class="([^"]*)"/g)];
      const spans = tiles.map(([, tile = ""]) => Number(/lg:col-span-(\d)/.exec(tile)?.[1] ?? 1));
      expect(spans).toHaveLength(count);
      expect(spans.reduce((sum, span) => sum + span, 0)).toBe(Number(list?.[1]));
    }
  });

  it("leaves the destinations out while none is public or the API cannot say", () => {
    for (const destinations of [[], null]) {
      const page = renderToStaticMarkup(<HomePage destinations={destinations} />);
      expect(page).not.toContain("Curated destinations.");
    }
  });

  it("publishes no wedding, article or quote until AMPM supplies its own", () => {
    expect(html).not.toMatch(/<blockquote|Real celebrations|\/our-work|\/insights/);
  });

  it("claims no number of hotels, which only the catalogue can say", () => {
    expect(html).not.toMatch(/(\d|hundred|thousand)\+? hotels/i);
  });

  it("begins the enquiry with the wedding alone: nothing about the person goes into the address", () => {
    const form = /<form.*?<\/form>/.exec(html)?.[0] ?? "";
    expect(form).toMatch(/<form[^>]*action="\/contact"/);
    const names = [...form.matchAll(/ name="([^"]+)"/g)].map((match) => match[1]);
    expect(names).toEqual(["destination", "guests", "from", "to"]);
    expect(html).toMatch(/href="\/contact\?type=demo"/);
  });

  it("promises WhatsApp only once there is a WhatsApp number to open", () => {
    expect(html).not.toContain("WhatsApp");
  });

  it("shows no prices anywhere (the site never quotes a rate)", () => {
    expect(html).not.toMatch(/₹|INR|lakh/);
  });
});
