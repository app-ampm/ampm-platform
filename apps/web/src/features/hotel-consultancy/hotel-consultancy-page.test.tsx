import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HotelConsultancyPage } from "./hotel-consultancy-page";

/** The hotel consultancy as the server sends it (AsHotelConsultancy). */
describe("hotel consultancy page", () => {
  const html = renderToStaticMarkup(<HotelConsultancyPage />);

  it("opens with the page's one h1 and one thing to press", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(/href="\/contact"[^>]*><span[^>]*>Request a property review<\/span>/);
  });

  it("answers five questions, each by a part of the service", () => {
    expect(html).toContain("Can everyone stay together?");
    expect(html).toContain("Accommodation &amp; Room Inventory");
    expect(html).toContain("Should you go ahead?");
  });

  it("says that its plan and its shortlist are examples, and quotes no rate", () => {
    expect(html).toContain("An example, not a real hotel");
    expect(html).toContain("Sample shortlist, 300 guests");
    expect(html).not.toMatch(/₹|INR|lakh/);
  });

  it("reads the drawing out in words", () => {
    expect(html).toMatch(/<svg role="img" aria-label="An example plan of a lakeside hotel:/);
  });

  it("gives the sample as a table whose rows and columns are named", () => {
    expect(html.match(/<th scope="col"/g)).toHaveLength(3);
    const rows = [...html.matchAll(/<th scope="row"[^>]*>([^<]+)</g)].map((match) => match[1]);
    expect(rows).toEqual([
      "Rooms",
      "Largest venue, guests",
      "Venues",
      "Room rates",
      "Rate last checked",
      "Our view",
    ]);
  });
});
