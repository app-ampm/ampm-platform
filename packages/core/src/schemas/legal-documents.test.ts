import { describe, expect, it } from "vitest";

import {
  isConsentedLegalKind,
  legalDocumentDraftRequest,
  parseLegalBody,
  publicLegalDocument,
} from "./legal-documents";

describe("parseLegalBody (D-242)", () => {
  it("lays out headings, paragraphs joined across lines, and lists", () => {
    const body = [
      "## Who we are",
      "AMPM plans weddings",
      "across India.",
      "",
      "What we keep:",
      "- your name",
      "* your phone number",
      "",
      "### Contact",
      "Write to us.",
    ].join("\r\n");
    expect(parseLegalBody(body)).toEqual([
      { type: "heading", text: "Who we are" },
      { type: "paragraph", text: "AMPM plans weddings across India." },
      { type: "paragraph", text: "What we keep:" },
      { type: "list", items: ["your name", "your phone number"] },
      { type: "heading", text: "Contact" },
      { type: "paragraph", text: "Write to us." },
    ]);
  });

  it("ends a list at the next plain line, and keeps markup as text", () => {
    expect(parseLegalBody("- one\n<b>two</b>")).toEqual([
      { type: "list", items: ["one"] },
      { type: "paragraph", text: "<b>two</b>" },
    ]);
    expect(parseLegalBody("  \n\n")).toEqual([]);
  });
});

describe("legal document contracts", () => {
  it("accepts a draft of a known kind and refuses an empty text or an unknown kind", () => {
    expect(
      legalDocumentDraftRequest.parse({ kind: "refunds", version: "2027-01", body: " Text " }).body,
    ).toBe("Text");
    expect(
      legalDocumentDraftRequest.safeParse({ kind: "refunds", version: "1", body: " " }).success,
    ).toBe(false);
    expect(
      legalDocumentDraftRequest.safeParse({ kind: "cookies", version: "1", body: "x" }).success,
    ).toBe(false);
  });

  it("names privacy and terms as the texts everyone accepts, not the refund page", () => {
    expect(isConsentedLegalKind("privacy")).toBe(true);
    expect(isConsentedLegalKind("terms")).toBe(true);
    expect(isConsentedLegalKind("refunds")).toBe(false);
  });

  it("sends the site no field beyond the version in force and its blocks", () => {
    const view = {
      kind: "terms",
      version: "2027-01",
      publishedAt: "2027-01-02T10:00:00.000Z",
      blocks: [{ type: "paragraph", text: "x" }],
    };
    expect(publicLegalDocument.parse(view)).toEqual(view);
    expect(publicLegalDocument.safeParse({ ...view, body: "x" }).success).toBe(false);
  });
});
