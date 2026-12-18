import type { ReactNode } from "react";

import { SiteFrame } from "@/components/site";
import { analytics } from "@/features/analytics/analytics";
import { AnalyticsScript } from "@/features/analytics/analytics-script";

/**
 * The marketing pages' frame (W1–W8): every page in this group sits between the glass top bar and the
 * footer, with the chat pill floating over it (SiteFrame). The group adds nothing to the address. The
 * visit counter's script is drawn here, and only while it is switched on (D-243).
 */
export default function SiteLayout({ children }: { readonly children: ReactNode }) {
  return (
    <>
      {analytics === null ? null : <AnalyticsScript setup={analytics} />}
      <SiteFrame>{children}</SiteFrame>
    </>
  );
}
