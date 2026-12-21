import type { Metadata } from "next";

import { PRIVACY_HREF, SITE_COPY } from "@/components/site";
import { fetchLegalDocument } from "@/features/legal/legal-documents";
import { LegalDocumentPage, legalVersionOf } from "@/features/legal/legal-document-page";
import { LEGAL_SAMPLES } from "@/features/legal/legal-samples";

export const metadata: Metadata = {
  title: SITE_COPY.termsTitle,
  description: SITE_COPY.termsDescription,
};

const FRAME = {
  lead: SITE_COPY.termsDescription,
  other: { href: PRIVACY_HREF, label: SITE_COPY.privacy },
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** The terms of use in force (D-242), or a sample, marked as one, until the Super Admin publishes them. */
export default async function Page() {
  const document = await fetchLegalDocument("terms");
  if (!document) {
    return (
      <LegalDocumentPage
        {...FRAME}
        title={SITE_COPY.termsHeading}
        blocks={LEGAL_SAMPLES.terms}
        isSample
      />
    );
  }
  return (
    <LegalDocumentPage
      {...FRAME}
      title={SITE_COPY.termsHeading}
      blocks={document.blocks}
      version={legalVersionOf(document)}
    />
  );
}
