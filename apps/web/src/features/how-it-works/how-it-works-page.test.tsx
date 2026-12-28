import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { PlanPublicView } from "@ampm/core";

import { COMPARISON_ROWS, FAQ_ITEMS, STAGE_PLANS } from "./how-it-works-content";
import { HowItWorksPage } from "./how-it-works-page";

/** Text as React writes it into HTML (apostrophes and ampersands escaped). */
function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

const DISCOVERY: PlanPublicView = {
  id: "01a1b268-cb1c-71e3-8582-38b042d8fc3f",
  planKey: "discovery",
  name: "Hotel Discovery",
  planType: "hotel_discovery",
  billingType: "one_time",
  price: { minor: 5_000_000, currency: "INR" },
  termDays: 30,
  trialDays: null,
  termsVersion: "2026-11",
  modules: [{ moduleKey: "hotel_discovery", accessLevel: "full" }],
};

/** PUB-02 + PUB-07 rendered as the server sends it: the board's words, the plans and the links. */
describe("how it works page", () => {
  // The plans come from the public catalogue at render time (plan-price.ts); here, the seed's plan.
  const html = renderToStaticMarkup(<HowItWorksPage plans={[DISCOVERY]} />);

  it("opens with the page's one h1", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(
      /<h1 [^>]*id="how-it-works-heading"[^>]*>Three stages. Pay for the one you need.<\/h1>/,
    );
  });

  it("shows the three stages in order, with the price on hotel discovery only", () => {
    const titles = [...html.matchAll(/<h2[^>]*>(\d\. [^<]+)<\/h2>/g)].map((match) => match[1]);
    expect(titles).toEqual(STAGE_PLANS.map((stage) => `${stage.number}. ${stage.title}`));
    // Once on the discovery stage, once on the plan's own card.
    expect(html.match(/>₹<\/span>50,000/g)).toHaveLength(2);
    expect(html).toContain("50,000 for one month</p>");
    expect(html.match(/>You get<\/h3>/g)).toHaveLength(3);
    expect(html.match(/>AMPM does<\/h3>/g)).toHaveLength(3);
    for (const stage of STAGE_PLANS)
      for (const item of [...stage.youGet, ...stage.ampmDoes])
        expect(html).toContain(`>${escapeHtml(item)}</span></li>`);
  });

  it("leaves the price out, terms kept, and puts plans on request when the catalogue could not say", () => {
    const withoutPrice = renderToStaticMarkup(<HowItWorksPage plans={null} />);
    expect(withoutPrice).not.toContain("₹");
    expect(withoutPrice).toContain("One month from the day it activates.");
    expect(withoutPrice).toContain("Plans on request.");
    expect(renderToStaticMarkup(<HowItWorksPage plans={[]} />)).toContain("Plans on request.");
  });

  it("gives each plan on sale a card: price, term, inclusions and its terms version", () => {
    expect(html).toMatch(/<section aria-labelledby="plans-heading"/);
    expect(html).toContain(">Hotel Discovery</h3>");
    expect(html).toContain("One-time, 30 days from payment");
    expect(html).toContain(">Hotel discovery</span></li>");
    expect(html).toMatch(/href="\/terms"[^>]*>Terms, version (<!-- -->)?2026-11<\/a>/);
    expect(html).toMatch(/href="\/refunds"[^>]*>Non-refundable<\/a>/);
    expect(html).not.toContain("Plans on request.");
  });

  it("compares the stages in a table named by its heading, each check spoken as a word", () => {
    expect(html).toMatch(/<table aria-labelledby="comparison-heading"/);
    const columns = [...html.matchAll(/<th scope="col"[^>]*>([^<]+)</g)];
    expect(columns.map((match) => match[1])).toEqual(["Discovery", "Assistance", "Management"]);
    const rows = [...html.matchAll(/<th scope="row"[^>]*>([^<]+)</g)];
    expect(rows.map((match) => match[1])).toEqual(COMPARISON_ROWS.map((row) => row.label));
    // The board's checks: everything in management, assistance from availability checks up.
    expect(html.match(/>Included<\/span>/g)).toHaveLength(16);
    expect(html.match(/>Not included<\/span>/g)).toHaveLength(8);
  });

  it("claims no number of hotels, which only the catalogue can say", () => {
    expect(html).toContain("Search and filter hotels across India");
    expect(html).not.toMatch(/(\d|hundred|thousand)\+? hotels/i);
  });

  it("closes with the demo, said to open by itself, and one request for it", () => {
    expect(html).toMatch(/<h2[^>]*>Try it before you buy<\/h2>/);
    expect(html).toContain("three destinations with one real hotel in each");
    expect(html).toContain("It opens as soon as you type the code we send you.");
    expect(html.match(/href="\/contact\?type=demo"/g)).toHaveLength(1);
  });

  it("answers the questions in closed disclosures on a phone and in full from a tablet", () => {
    expect(html.match(/<details /g)).toHaveLength(FAQ_ITEMS.length);
    expect(html).not.toContain("<details open");
    for (const { question, answer } of FAQ_ITEMS) {
      expect(html.split(`>${escapeHtml(question)}</h3>`)).toHaveLength(3);
      expect(html.split(`>${escapeHtml(answer)}</p>`)).toHaveLength(3);
    }
  });
});
