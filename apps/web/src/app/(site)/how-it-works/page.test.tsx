import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type * as PlanPrice from "@/features/how-it-works/plan-price";

import Page, { dynamic, metadata } from "./page";

// The route reads the plan catalogue; the reader has its own tests (plan-price.test.ts).
vi.mock("@/features/how-it-works/plan-price", async (importActual) => ({
  ...(await importActual<typeof PlanPrice>()),
  fetchActivePlans: vi.fn(async () => [
    {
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
    },
  ]),
}));

/** The route renders per request (D-046: the strict-nonce CSP) with its own title. */
describe("/how-it-works route", () => {
  it("renders per request, under its own title and description", () => {
    expect(dynamic).toBe("force-dynamic");
    expect(metadata.title).toBe("How it works · AMPM");
    expect(metadata.description).toMatch(/^Three stages\. Pay for the one you need\./);
  });

  it("renders the How it works page with the catalogue's plans and discovery price", async () => {
    const html = renderToStaticMarkup(await Page());
    expect(html).toMatch(/<h1 [^>]*id="how-it-works-heading"/);
    expect(html.match(/>₹<\/span>50,000/g)).toHaveLength(2);
    expect(html).toContain(">Hotel Discovery</h3>");
  });
});
