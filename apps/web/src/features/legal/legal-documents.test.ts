import { describe, expect, it, vi } from "vitest";

import { env } from "@/env";

import { fetchLegalDocument, LEGAL_REVALIDATE_SECONDS, type LegalFetch } from "./legal-documents";

const DOCUMENT = {
  kind: "privacy",
  version: "2027-01",
  publishedAt: "2027-01-02T10:00:00.000Z",
  blocks: [{ type: "paragraph", text: "AMPM plans weddings." }],
};

function answering(body: unknown, status = 200): LegalFetch {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

describe("fetchLegalDocument (D-242)", () => {
  it("reads the version in force and lets Next reuse it for five minutes", async () => {
    const request = answering({ data: DOCUMENT });
    await expect(fetchLegalDocument("privacy", request)).resolves.toEqual(DOCUMENT);
    expect(request).toHaveBeenCalledWith(
      `${env.NEXT_PUBLIC_API_URL}/legal/public/privacy`,
      expect.objectContaining({ next: { revalidate: LEGAL_REVALIDATE_SECONDS } }),
    );
  });

  it("answers null while none is published, so the page shows its holding text", async () => {
    await expect(fetchLegalDocument("terms", answering({}, 404))).resolves.toBeNull();
  });

  it("throws when the API fails, rather than show a placeholder for a text that exists", async () => {
    await expect(fetchLegalDocument("terms", answering({}, 503))).rejects.toThrow(/503/);
    await expect(fetchLegalDocument("terms", answering({ data: { kind: "x" } }))).rejects.toThrow();
  });
});
