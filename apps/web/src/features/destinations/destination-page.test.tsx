import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DestinationPage } from "./destination-page";
import { UDAIPUR_PAGE } from "./destinations.fixtures";

/** One destination's page (PUB-04, D-241) as the server sends it. */
describe("destination page", () => {
  const html = renderToStaticMarkup(<DestinationPage destination={UDAIPUR_PAGE} />);

  it("names the place as the page's heading, under its region", () => {
    expect(html).toMatch(/<h1 id="destination-heading"[^>]*>Udaipur<\/h1>/);
    expect(html.indexOf(">Rajasthan<")).toBeLessThan(html.indexOf(">Udaipur</h1>"));
    expect(html).toContain("Lake palaces, ghats and courtyards");
  });

  it("says when to go and how to get there", () => {
    expect(html).toContain("<dt");
    expect(html).toContain("When to go");
    expect(html).toContain("October to March, warm days and cool evenings.");
    expect(html).toContain("Getting there");
  });

  it("lists the showcase hotels by name, with a cover where one is public and a placeholder otherwise", () => {
    expect(html).toContain('<ul aria-labelledby="destination-hotels"');
    expect(html).toMatch(
      /<img src="http:\/\/localhost:3900\/media\/blob\?key=a&amp;sig=1" alt="Hotel photo · Aravalli Lake Resort"/,
    );
    expect(html).toContain(">Raj Niwas Palace</span>");
    expect(html).not.toContain('alt="Hotel photo · Raj Niwas Palace"');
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
      />,
    );
    expect(bare).not.toContain("<dl");
    expect(bare).not.toContain("destination-hotels");
    expect(bare).toContain(">Destination<");
  });

  it("leads back to every destination and quotes no price", () => {
    expect(html).toMatch(/href="\/destinations"[^>]*><span[^>]*>← All destinations<\/span>/);
    expect(html).not.toMatch(/₹|INR|lakh/);
  });
});
