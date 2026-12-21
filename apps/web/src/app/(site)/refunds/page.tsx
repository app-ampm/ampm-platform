import type { Metadata } from "next";

import { SITE_COPY, TERMS_HREF } from "@/components/site";
import { fetchLegalDocument } from "@/features/legal/legal-documents";
import { LegalDocumentPage, legalVersionOf } from "@/features/legal/legal-document-page";
import { REFUND_STATEMENT } from "@/features/legal/refund-statement";

export const metadata: Metadata = {
  title: SITE_COPY.refundsTitle,
  description: SITE_COPY.refundsDescription,
};

const FRAME = {
  lead: SITE_COPY.refundsDescription,
  other: { href: TERMS_HREF, label: SITE_COPY.terms },
};

// Matches the layout's per-request rendering so the strict-nonce CSP reaches Next's scripts (D-046).
export const dynamic = "force-dynamic";

/** The refund page in force (D-242), or the no-refund rule (Q3) until the Super Admin publishes one. */
export default async function Page() {
  const document = await fetchLegalDocument("refunds");
  if (!document)
    return <LegalDocumentPage {...FRAME} title={SITE_COPY.refunds} blocks={REFUND_STATEMENT} />;
  return (
    <LegalDocumentPage
      {...FRAME}
      title={SITE_COPY.refunds}
      blocks={document.blocks}
      version={legalVersionOf(document)}
    />
  );
}
