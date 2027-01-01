import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SiteFrame } from "@/components/site";
import { analytics } from "@/features/analytics/analytics";
import { AnalyticsScript } from "@/features/analytics/analytics-script";

/**
 * How a link to one of these pages looks where it is shared: its own title and line (Next takes them from the page)
 * over the picture in `opengraph-image.png` beside this file. The guests' and the hotels' private pages have none.
 */
export const metadata: Metadata = {
  openGraph: { type: "website", siteName: "AMPM Management", locale: "en_IN" },
  twitter: { card: "summary_large_image" },
};

/**
 * The marketing pages' frame: every page in this group sits between the top bar and the footer
 * (SiteFrame). The group adds nothing to the address. The visit counter's script is drawn here, and only
 * while it is switched on (D-243).
 */
export default function SiteLayout({ children }: { readonly children: ReactNode }) {
  return (
    <>
      {analytics === null ? null : <AnalyticsScript setup={analytics} />}
      <SiteFrame>{children}</SiteFrame>
    </>
  );
}
