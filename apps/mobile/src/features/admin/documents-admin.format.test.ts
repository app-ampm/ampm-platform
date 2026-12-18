import {
  downloadsLabel,
  fileFacts,
  linkChip,
  openLinksLabel,
  visibilityTone,
} from "./documents-admin.format";

describe("documents admin words (D-238)", () => {
  it("counts open links and downloads", () => {
    expect(openLinksLabel(0)).toBe("No open links");
    expect(openLinksLabel(3)).toBe("3 open links");
    expect(downloadsLabel({ downloadCount: 0, maxDownloads: 1 })).toBe("0 of 1 download");
  });

  it("describes a file and flags anything wider than internal", () => {
    expect(fileFacts({ mimeType: "image/png", sizeBytes: null, versionNumber: 1 })).toBe(
      "PNG · version 1",
    );
    expect(visibilityTone("internal")).toBe("neutral");
    expect(visibilityTone("client")).toBe("warning");
    expect(linkChip("revoked")).toEqual({ label: "Revoked", tone: "danger" });
  });
});
