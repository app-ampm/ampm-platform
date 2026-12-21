import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DESTINATIONS_COPY, inRegion, listNames } from "./destinations-content";
import { PUBLIC_DESTINATIONS } from "./destinations.fixtures";
import { DestinationsPage } from "./destinations-page";
import { regionsOf } from "./public-destinations";
import { RegionFilter } from "./region-filter";

/** PUB-04 as the server sends it (all regions shown), and the filter that narrows it in the browser. */
describe("destinations page (D-241)", () => {
  const html = renderToStaticMarkup(<DestinationsPage destinations={PUBLIC_DESTINATIONS} />);

  it("opens with the page's one h1, then counts the places", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(/<h1 [^>]*id="destinations-heading"[^>]*>Where we plan<\/h1>/);
    expect(html).toContain(">Seven places we know well</h2>");
  });

  it("shows every public destination, each card opening its page", () => {
    const names = [...html.matchAll(/<h3[^>]*>([^<]+)<\/h3>/g)].map((match) => match[1]);
    expect(names).toEqual(PUBLIC_DESTINATIONS.map((destination) => destination.name));
    expect(html).toMatch(/<a [^>]*href="\/destinations\/udaipur"/);
    expect(html).not.toContain("aria-current");
    expect(html).toContain("Forts and painted courtyards");
    // The drawing is decoration: the card's own words name the place.
    expect(html).toMatch(/<img[^>]*src="\/art\/lake.svg"[^>]*alt=""|<img[^>]*alt=""[^>]*lake.svg"/);
  });

  it("offers the regions the team entered, with All pressed until one is chosen", () => {
    expect(html).toContain('role="group" aria-label="Filter destinations by region"');
    expect(html).toMatch(/<button[^>]*aria-pressed="true"[^>]*><span[^>]*>All<\/span>/);
    for (const region of ["South", "West coast", "Rajasthan", "Himalayas"])
      expect(html).toMatch(new RegExp(`aria-pressed="false"[^>]*><span[^>]*>${region}</span>`));
    expect(html).toContain('<p role="status" class="sr-only">7 destinations</p>');
  });

  it("says when none is public yet, and keeps the enquiry open", () => {
    const empty = renderToStaticMarkup(<DestinationsPage destinations={[]} />);
    expect(empty).toContain("Our destinations are on their way here.");
    expect(empty).toMatch(/href="\/contact"[^>]*><span[^>]*>Tell us where<\/span>/);
    expect(empty).not.toContain('role="group"');
  });

  it("says when the API could not answer, rather than failing", () => {
    const unavailable = renderToStaticMarkup(<DestinationsPage destinations={null} />);
    expect(unavailable).toContain("We could not load our destinations just now.");
  });

  it("leaves the filter out when there is only one region to choose", () => {
    const one = renderToStaticMarkup(
      <DestinationsPage destinations={PUBLIC_DESTINATIONS.filter((d) => d.region === "South")} />,
    );
    expect(one).not.toContain('role="group"');
  });

  it("shows no prices anywhere (the site never quotes a rate)", () => {
    expect(html).not.toMatch(/₹|INR|lakh/);
  });
});

describe("region filter", () => {
  it("lists each region once, in the order its first destination comes, skipping none", () => {
    expect(regionsOf(PUBLIC_DESTINATIONS)).toEqual([
      "South",
      "West coast",
      "Rajasthan",
      "Himalayas",
    ]);
  });

  it("keeps every destination for All and only a region's for a region, in order", () => {
    expect(inRegion(PUBLIC_DESTINATIONS, "all")).toHaveLength(7);
    expect(inRegion(PUBLIC_DESTINATIONS, "Rajasthan").map((d) => d.name)).toEqual([
      "Jaipur",
      "Udaipur",
    ]);
  });

  it("marks the chosen region pressed", () => {
    const html = renderToStaticMarkup(
      <RegionFilter regions={["South", "Rajasthan"]} value="South" onChange={() => undefined} />,
    );
    expect(html).toMatch(/aria-pressed="true"[^>]*><span[^>]*>South<\/span>/);
    expect(html).toMatch(/aria-pressed="false"[^>]*><span[^>]*>All<\/span>/);
  });

  it("counts in words up to twelve and lists names as a sentence does", () => {
    expect(DESTINATIONS_COPY.count(1)).toBe("One place we know well");
    expect(DESTINATIONS_COPY.count(14)).toBe("14 places we know well");
    expect(DESTINATIONS_COPY.seeAll(9)).toBe("All nine destinations");
    expect(listNames(["A", "B", "C"])).toBe("A, B and C");
    expect(listNames(["A"])).toBe("A");
  });

  it("reads out how many destinations a filter leaves", () => {
    expect(DESTINATIONS_COPY.shown(2, "South")).toBe("2 destinations in South");
    expect(DESTINATIONS_COPY.shown(1, "West coast")).toBe("1 destination in West coast");
  });
});
