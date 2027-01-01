import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ARTICLES, areInsightsReady } from "@/features/insights/articles";
import { INSIGHTS_COPY } from "@/features/insights/insights-content";
import { InsightsPage } from "@/features/insights/insights-page";

export const metadata: Metadata = {
  title: INSIGHTS_COPY.metaTitle,
  description: INSIGHTS_COPY.lead,
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** What AMPM's people have written (AsInsights). Not found until there are enough articles to open with. */
export default function Page() {
  if (!areInsightsReady) notFound();
  return <InsightsPage articles={ARTICLES} />;
}
