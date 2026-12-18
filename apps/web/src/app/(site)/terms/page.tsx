import type { Metadata } from "next";

import { SITE_COPY } from "@/components/site";
import { fetchLegalDocument } from "@/features/legal/legal-documents";
import { LegalDocumentPage, legalVersionOf } from "@/features/legal/legal-document-page";
import { LegalPlaceholder } from "@/features/legal/legal-placeholder";

export const metadata: Metadata = {
  title: SITE_COPY.termsTitle,
  description: SITE_COPY.termsPlaceholder,
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** The terms of use in force (D-242), or their holding line until the Super Admin publishes them. */
export default async function Page() {
  const document = await fetchLegalDocument("terms");
  if (!document) {
    return <LegalPlaceholder title={SITE_COPY.termsHeading} body={SITE_COPY.termsPlaceholder} />;
  }
  return (
    <LegalDocumentPage
      title={SITE_COPY.termsHeading}
      blocks={document.blocks}
      version={legalVersionOf(document)}
    />
  );
}
