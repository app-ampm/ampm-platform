// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { buttonNamed, mount, press } from "@ampm/web-forms/testing";
import { describe, expect, it } from "vitest";

import { destinationItems } from "./destination-tiles";
import { DestinationsBrowser } from "./destinations-browser";
import { DESTINATIONS_COPY, inRegion, listNames } from "./destinations-content";
import { PUBLIC_DESTINATIONS, UDAIPUR_PAGE } from "./destinations.fixtures";
import { DestinationsPage } from "./destinations-page";
import { regionsOf } from "./public-destinations";

/** PUB-04 as the server sends it (all regions shown), and the filter that narrows it in the browser. */
describe("destinations page (D-241)", () => {
  const html = renderToStaticMarkup(<DestinationsPage destinations={PUBLIC_DESTINATIONS} />);

  it("opens with the page's one h1", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(
      /<h1 [^>]*id="destinations-heading"[^>]*>Curated destinations\. Considered decisions\.<\/h1>/,
    );
  });

  it("shows every public destination, each opening its page", () => {
    for (const { slug, name } of PUBLIC_DESTINATIONS) {
      expect(html).toContain(`>${name}</`);
      expect(html).toContain(`href="/destinations/${slug}"`);
    }
    expect(html).toContain("Forts and painted courtyards");
    // The photograph is decoration: the words on it name the place.
    expect(html).toMatch(/<img[^>]*alt=""[^>]*lake\.jpg/);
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

  it("compares the places by what the team has written, and only once two have something", () => {
    expect(html).not.toContain("How they compare.");
    const goa = { ...UDAIPUR_PAGE, slug: "goa", name: "Goa", gettingThere: null };
    const page = (details: readonly (typeof UDAIPUR_PAGE)[]) =>
      renderToStaticMarkup(
        <DestinationsPage destinations={PUBLIC_DESTINATIONS} details={details} />,
      );
    expect(page([UDAIPUR_PAGE])).not.toContain("How they compare.");
    const compared = page([UDAIPUR_PAGE, goa]);
    expect(compared).toMatch(/<table aria-labelledby="compare-heading"/);
    const columns = [...compared.matchAll(/<th scope="col"[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(columns).toEqual(["Destination", "Best months", "Getting there"]);
    expect(compared.match(/<th scope="row"/g)).toHaveLength(2);
  });
});

describe("choosing a region", () => {
  it("keeps that region's places, one of them large, and reads out how many", async () => {
    const { host, unmount } = await mount(
      <DestinationsBrowser
        items={destinationItems(PUBLIC_DESTINATIONS)}
        regions={regionsOf(PUBLIC_DESTINATIONS)}
      />,
    );
    await press(buttonNamed(host, "Rajasthan"));
    expect(host.querySelector('[role="status"]')?.textContent).toBe("2 destinations in Rajasthan");
    const links = [...host.querySelectorAll("a")].map((link) => link.getAttribute("href"));
    expect(links).toEqual(["/destinations/jaipur", "/destinations/udaipur"]);
    unmount();
  });

  it("gives the half page to a place the team has written about", () => {
    const [coorg, , , kerala] = PUBLIC_DESTINATIONS;
    const html = renderToStaticMarkup(
      <DestinationsBrowser
        items={destinationItems([kerala, coorg].filter((place) => place !== undefined))}
        regions={[]}
      />,
    );
    expect(html).toMatch(/<h2 [^>]*id="place-coorg"/);
    expect(html).not.toContain('id="place-kerala"');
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

  it("lists names as a sentence does", () => {
    expect(listNames(["A", "B", "C"])).toBe("A, B and C");
    expect(listNames(["A"])).toBe("A");
  });

  it("reads out how many destinations a filter leaves", () => {
    expect(DESTINATIONS_COPY.shown(2, "South")).toBe("2 destinations in South");
    expect(DESTINATIONS_COPY.shown(1, "West coast")).toBe("1 destination in West coast");
  });
});
