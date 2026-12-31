import {
  documentSummary,
  downloadsLabel,
  fileFacts,
  linkState,
  openLinksLabel,
  visibilityLabel,
} from "./documents-admin.format";

describe("documents admin words (D-238)", () => {
  it("counts the open links, and how often one was opened", () => {
    expect(openLinksLabel(0)).toBe("None open");
    expect(openLinksLabel(3)).toBe("3 open");
    expect(downloadsLabel({ downloadCount: 0, maxDownloads: 1 })).toBe("Opened 0 of 1 time");
  });

  it("describes a file, who can open it, and where a link to it stands", () => {
    expect(fileFacts({ mimeType: "image/png", sizeBytes: null, versionNumber: 1 })).toBe(
      "PNG, version 1",
    );
    expect(visibilityLabel("public")).toBe("Everyone");
    expect(linkState("active")).toEqual({ label: "Open", tone: "success" });
    expect(linkState("revoked")).toEqual({ label: "Closed", tone: "neutral" });
  });

  it("reads a row aloud as one phrase", () => {
    expect(
      documentSummary({
        id: "1",
        title: "Fact sheet",
        documentType: "fact_sheet",
        ownerType: "hotel",
        ownerId: "2",
        mimeType: "application/pdf",
        sizeBytes: 2048,
        versionNumber: 2,
        visibility: "internal",
        createdAt: "2026-12-10T09:00:00Z",
        activeLinks: 0,
      }),
    ).toBe(
      "Fact sheet, Fact sheet, belongs to: hotel, who can open it: only the team, links: none open",
    );
  });
});
