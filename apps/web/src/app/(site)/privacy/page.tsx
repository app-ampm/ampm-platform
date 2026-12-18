import type { Metadata } from "next";

import { SITE_COPY } from "@/components/site";
import { fetchLegalDocument } from "@/features/legal/legal-documents";
import { LegalDocumentPage, legalVersionOf } from "@/features/legal/legal-document-page";
import { LegalPlaceholder } from "@/features/legal/legal-placeholder";

export const metadata: Metadata = {
  title: SITE_COPY.privacyTitle,
  description: SITE_COPY.privacyPlaceholder,
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** The privacy notice in force (D-242), or its holding line until the Super Admin publishes one. */
export default async function Page() {
  const document = await fetchLegalDocument("privacy");
  if (!document) {
    return <LegalPlaceholder title={SITE_COPY.privacy} body={SITE_COPY.privacyPlaceholder} />;
  }
  return (
    <LegalDocumentPage
      title={SITE_COPY.privacy}
      blocks={document.blocks}
      version={legalVersionOf(document)}
    />
  );
}
