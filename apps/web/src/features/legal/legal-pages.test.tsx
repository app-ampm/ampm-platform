import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import PrivacyPage, {
  dynamic as privacyDynamic,
  metadata as privacyMeta,
} from "@/app/(site)/privacy/page";
import RefundsPage, { metadata as refundsMeta } from "@/app/(site)/refunds/page";
import TermsPage, { dynamic as termsDynamic, metadata as termsMeta } from "@/app/(site)/terms/page";

const fetchLegalDocument = vi.fn();
vi.mock("@/features/legal/legal-documents", () => ({
  fetchLegalDocument: (kind: string) => fetchLegalDocument(kind),
}));

afterEach(() => fetchLegalDocument.mockReset());

const PUBLISHED = {
  kind: "terms",
  version: "2027-01",
  publishedAt: "2027-01-02T10:00:00.000Z",
  blocks: [
    { type: "heading", text: "Using AMPM" },
    { type: "paragraph", text: "Be kind <b>always</b>." },
    { type: "list", items: ["one", "two"] },
  ],
};

/** The privacy, terms and refund pages (D-242): the version in force, or their holding text. */
describe("legal pages", () => {
  it("render per request under their own titles (D-046: the strict-nonce CSP)", () => {
    expect(privacyDynamic).toBe("force-dynamic");
    expect(termsDynamic).toBe("force-dynamic");
    expect(privacyMeta.title).toBe("Privacy notice · AMPM");
    expect(termsMeta.title).toBe("Terms of use · AMPM");
    expect(refundsMeta.title).toBe("Refunds · AMPM");
  });

  it("hold their place, naming the document, until the Super Admin publishes one", async () => {
    fetchLegalDocument.mockResolvedValue(null);
    const privacy = renderToStaticMarkup(await PrivacyPage());
    expect(fetchLegalDocument).toHaveBeenCalledWith("privacy");
    expect(privacy).toMatch(/<h1 [^>]*>Privacy notice<\/h1>/);
    expect(privacy).toContain("AMPM publishes its privacy notice here before the site launches.");
    const terms = renderToStaticMarkup(await TermsPage());
    expect(terms).toMatch(/<h1 [^>]*>Terms of use<\/h1>/);
    expect(terms).toContain("AMPM publishes its terms of use here before the site launches.");
  });

  it("show the version in force with its date, its headings, paragraphs and lists as text", async () => {
    fetchLegalDocument.mockResolvedValue(PUBLISHED);
    const terms = renderToStaticMarkup(await TermsPage());
    expect(terms).toContain("Version 2027-01 · in force from 2 Jan 2027");
    expect(terms).toMatch(/<h2 [^>]*>Using AMPM<\/h2>/);
    expect(terms).toContain("Be kind &lt;b&gt;always&lt;/b&gt;.");
    expect(terms).toMatch(/<ul [^>]*><li [^>]*>one<\/li><li [^>]*>two<\/li><\/ul>/);
    expect(terms).not.toContain("before the site launches");
  });

  it("state the no-refund rule until a refund page is published, then show that page", async () => {
    fetchLegalDocument.mockResolvedValue(null);
    const statement = renderToStaticMarkup(await RefundsPage());
    expect(fetchLegalDocument).toHaveBeenCalledWith("refunds");
    expect(statement).toMatch(/<h1 [^>]*>Refunds<\/h1>/);
    expect(statement).toContain("AMPM does not refund the hotel discovery subscription.");
    expect(statement).not.toContain("Version");
    fetchLegalDocument.mockResolvedValue({ ...PUBLISHED, kind: "refunds" });
    expect(renderToStaticMarkup(await RefundsPage())).toContain("Version 2027-01");
  });
});
