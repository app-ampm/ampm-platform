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

/** The privacy, terms and refund pages (D-242): the version in force, or sample wording that says so. */
describe("legal pages", () => {
  it("render per request under their own titles (D-046: the strict-nonce CSP)", () => {
    expect(privacyDynamic).toBe("force-dynamic");
    expect(termsDynamic).toBe("force-dynamic");
    expect(privacyMeta.title).toBe("Privacy notice · AMPM");
    expect(termsMeta.title).toBe("Terms of use · AMPM");
    expect(refundsMeta.title).toBe("Refunds · AMPM");
  });

  it("show sample wording, marked as a sample, until the Super Admin publishes one (D-253)", async () => {
    fetchLegalDocument.mockResolvedValue(null);
    const privacy = renderToStaticMarkup(await PrivacyPage());
    expect(fetchLegalDocument).toHaveBeenCalledWith("privacy");
    expect(privacy).toMatch(/<h1 [^>]*>Privacy<\/h1>/);
    expect(privacy).toMatch(/<p role="note"[^>]*>This is sample wording\./);
    expect(privacy).toMatch(/<h2 [^>]*>What we collect<\/h2>/);
    expect(privacy).not.toContain("Version ");
    const terms = renderToStaticMarkup(await TermsPage());
    expect(terms).toMatch(/<h1 [^>]*>Terms of use<\/h1>/);
    expect(terms).toContain("This is sample wording.");
    expect(terms).toMatch(/<h2 [^>]*>Prices and availability<\/h2>/);
  });

  it("show the version in force with its date, its headings, paragraphs and lists as text", async () => {
    fetchLegalDocument.mockResolvedValue(PUBLISHED);
    const terms = renderToStaticMarkup(await TermsPage());
    expect(terms).toContain("Version 2027-01, in force from 2 January 2027");
    expect(terms).toMatch(/<h2 [^>]*>Using AMPM<\/h2>/);
    expect(terms).toContain("Be kind &lt;b&gt;always&lt;/b&gt;.");
    expect(terms).toMatch(/<ul [^>]*><li [^>]*>one<\/li><li [^>]*>two<\/li><\/ul>/);
    expect(terms).not.toContain("sample wording");
  });

  it("offer a way to ask, and the other two, the one on screen marked", async () => {
    fetchLegalDocument.mockResolvedValue(PUBLISHED);
    const privacy = renderToStaticMarkup(await PrivacyPage());
    expect(privacy).toMatch(/href="\/contact"[^>]*>Write to us<\/a>/);
    expect(privacy).toContain('<nav aria-label="Legal pages"');
    for (const href of ["/privacy", "/terms", "/refunds"])
      expect(privacy).toMatch(new RegExp(`href="${href}"[^>]*><span`));
    expect(privacy.match(/aria-current="page"/g)).toHaveLength(1);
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
