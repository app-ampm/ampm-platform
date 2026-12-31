import type { Metadata } from "next";

import { AccessPage } from "@/features/access/access-page";
import { fetchActivePlans } from "@/features/how-it-works/plan-price";

export const metadata: Metadata = {
  title: "Ways to get access · AMPM",
  description:
    "Look around AMPM’s hotels for free in the demo, or open every hotel with its rates for a month.",
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/**
 * PUB-07, the ways to get access. The plans on sale are configuration (TW-92), read from the public catalogue as the page
 * renders; without an answer the price is on request.
 */
export default async function Page() {
  return <AccessPage plans={await fetchActivePlans()} />;
}
