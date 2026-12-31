import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CASE_STUDIES, isOurWorkReady } from "@/features/our-work/case-studies";
import { OUR_WORK_COPY } from "@/features/our-work/our-work-content";
import { OurWorkPage } from "@/features/our-work/our-work-page";

export const metadata: Metadata = {
  title: OUR_WORK_COPY.metaTitle,
  description: OUR_WORK_COPY.lead,
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** The weddings AMPM ran (AsWork). Not found until there is a real one to show, with the family's permission. */
export default function Page() {
  if (!isOurWorkReady) notFound();
  return <OurWorkPage studies={CASE_STUDIES} />;
}
