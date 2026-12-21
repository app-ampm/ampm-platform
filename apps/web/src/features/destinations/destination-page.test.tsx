import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DestinationPage } from "./destination-page";
import { PUBLIC_DESTINATIONS, UDAIPUR_PAGE } from "./destinations.fixtures";

/** One destination's page (PUB-04, D-241) as the server sends it. */
describe("destination page", () => {
  const html = renderToStaticMarkup(
    <DestinationPage destination={UDAIPUR_PAGE} all={PUBLIC_DESTINATIONS} />,
  );

  it("names the place as the page's one heading, over what it is like", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(/<h1 [^>]*id="destination-heading"[^>]*>Udaipur<\/h1>/);
    expect(html).toContain("Lake palaces, ghats and courtyards");
  });

  it("says when to go and how to get there", () => {
    expect(html).toContain("<dt");
    expect(html).toContain("When to go");
    expect(html).toContain("October to March, warm days and cool evenings.");
    expect(html).toContain("Getting there");
  });

  it("names the hotels AMPM works with, then shows them once one has a public cover", () => {
    expect(html).toContain("We work here with Aravalli Lake Resort and Raj Niwas Palace.");
    expect(html).toContain('<ul aria-labelledby="destination-hotels"');
    expect(html).toMatch(
      /<img src="http:\/\/localhost:3900\/media\/blob\?key=a&amp;sig=1" alt="Hotel photo of Aravalli Lake Resort"/,
    );
    expect(html).toContain(">Raj Niwas Palace</p>");
    expect(html).not.toContain('alt="Hotel photo of Raj Niwas Palace"');
    const uncovered = renderToStaticMarkup(
      <DestinationPage
        destination={{ ...UDAIPUR_PAGE, hotels: [{ name: "Raj Niwas Palace", coverUrl: null }] }}
        all={null}
      />,
    );
    expect(uncovered).toContain("We work here with Raj Niwas Palace.");
    expect(uncovered).not.toContain("destination-hotels");
  });

  it("plans the place with AMPM through the enquiry, the destination written in", () => {
    expect(html).toMatch(
      /href="\/contact\?destination=Udaipur"[^>]*><span[^>]*>Plan Udaipur with AMPM<\/span>/,
    );
  });

  it("leaves out what the team has not written, and the hotels when there are none", () => {
    const bare = renderToStaticMarkup(
      <DestinationPage
        destination={{
          ...UDAIPUR_PAGE,
          region: null,
          bestSeason: null,
          gettingThere: null,
          hotels: [],
        }}
        all={null}
      />,
    );
    expect(bare).not.toContain("<dl");
    expect(bare).not.toContain("destination-hotels");
    expect(bare).not.toContain("We work here with");
    expect(bare).not.toContain("places we know well");
  });

  it("goes on to every destination, this one marked as the page on screen, and quotes no price", () => {
    expect(html).toContain(">Seven places we know well</h2>");
    const current = [...html.matchAll(/<a [^>]*>/g)].filter((m) => m[0].includes("aria-current"));
    expect(current).toHaveLength(1);
    expect(current[0]?.[0]).toContain('href="/destinations/udaipur"');
    expect(html).not.toMatch(/₹|INR|lakh/);
  });
});
