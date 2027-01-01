import type { Metadata } from "next";

import { PRIVACY_HREF, SITE_COPY } from "@/components/site";
import { fetchLegalDocument } from "@/features/legal/legal-documents";
import { LegalDocumentPage, legalVersionOf } from "@/features/legal/legal-document-page";
import { LEGAL_SAMPLES } from "@/features/legal/legal-samples";

export const metadata: Metadata = {
  title: SITE_COPY.privacyTitle,
  description: SITE_COPY.privacyDescription,
};

const FRAME = {
  lead: SITE_COPY.privacyDescription,
  current: PRIVACY_HREF,
} as const;

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** The privacy notice in force (D-242), or a sample, marked as one, until the Super Admin publishes it. */
export default async function Page() {
  const document = await fetchLegalDocument("privacy");
  if (!document) {
    return (
      <LegalDocumentPage
        {...FRAME}
        title={SITE_COPY.privacy}
        blocks={LEGAL_SAMPLES.privacy}
        isSample
      />
    );
  }
  return (
    <LegalDocumentPage
      {...FRAME}
      title={SITE_COPY.privacy}
      blocks={document.blocks}
      version={legalVersionOf(document)}
    />
  );
}
