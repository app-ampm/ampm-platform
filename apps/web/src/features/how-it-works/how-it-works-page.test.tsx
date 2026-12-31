import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AccessPage } from "@/features/access/access-page";

import { HowItWorksPage } from "./how-it-works-page";
import { DISCOVERY_PLAN } from "./plan.fixtures";

/** PUB-02 rendered as the server sends it: three stages that stand alone, and what each costs. */
describe("how it works page", () => {
  // The plan comes from the public catalogue at render time (plan-price.ts); here, the seed's plan.
  const html = renderToStaticMarkup(<HowItWorksPage discovery={DISCOVERY_PLAN} />);

  it("opens with the page's one h1", () => {
    expect(html.match(/<h1 /g)).toHaveLength(1);
    expect(html).toMatch(
      /<h1 [^>]*id="how-it-works-heading"[^>]*>Three stages\. Stop at any of them\.<\/h1>/,
    );
  });

  it("shows the three stages in order, with the catalogue's price on the first only", () => {
    const titles = [...html.matchAll(/<h2[^>]*>(\d\. [^<]+)<\/h2>/g)].map((match) => match[1]);
    expect(titles).toEqual([
      "1. Find the hotel",
      "2. Get it booked",
      "3. Let us build the wedding",
    ]);
    expect(html.match(/₹50,000 for one month/g)).toHaveLength(1);
    expect(html.match(/>A fee, agreed first</g)).toHaveLength(2);
    expect(html).toMatch(/href="\/access"[^>]*>Ways to get access<\/a>/);
  });

  it("says how the first stage is paid, and no figure, when the catalogue could not say", () => {
    const withoutPrice = renderToStaticMarkup(<HowItWorksPage discovery={null} />);
    expect(withoutPrice).not.toContain("₹");
    expect(withoutPrice).toContain("One payment for one month");
  });

  it("closes with the enquiry", () => {
    expect(html).toMatch(/href="\/contact"[^>]*><span[^>]*>Ask us<\/span>/);
  });
});

/** PUB-07: the plans on sale beside the free demo. */
describe("ways to get access", () => {
  const html = renderToStaticMarkup(<AccessPage plans={[DISCOVERY_PLAN]} />);

  it("gives the plan on sale with its price, its length and its terms", () => {
    expect(html).toContain(">Hotel Discovery</h3>");
    expect(html).toContain(">₹50,000</p>");
    expect(html).toContain("For one month.");
    expect(html).toMatch(/href="\/terms"[^>]*>Terms, version 2026-11<\/a>/);
    expect(html).toMatch(/href="\/refunds"/);
    // No checkout on the public site (W-15): AMPM opens the account first.
    expect(html).toMatch(/href="\/contact"[^>]*><span[^>]*>Request access<\/span>/);
  });

  it("sets the free demo beside it, which nobody has to wait for", () => {
    expect(html).toContain(">Free</p>");
    expect(html).toMatch(/href="\/contact\?type=demo"[^>]*><span[^>]*>Open the demo<\/span>/);
    expect(html).toContain("the demo opens there and then");
  });

  it("puts the price on request when no plan is on sale or the catalogue could not say", () => {
    for (const plans of [[], null]) {
      const page = renderToStaticMarkup(<AccessPage plans={plans} />);
      expect(page).toContain(">On request</p>");
      expect(page).not.toContain("₹");
    }
  });

  it("says before anybody pays that it does not renew and is not refunded", () => {
    expect(html).toContain("It ends when its time is up.");
    expect(html).toContain("we don’t refund it");
  });
});
