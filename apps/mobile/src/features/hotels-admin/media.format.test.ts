import {
  isClientFacing,
  mediaHeading,
  mediaName,
  mediaRightsSummary,
  mediaRightsText,
  photoClearance,
  rightsClearedForClients,
  rightsLabel,
  rightsTone,
  scanStatusLabel,
  scanStatusTone,
  visibilityLabel,
  visibilityTone,
} from "./media.format";
import { mediaAssetFixture } from "./hotels-admin.test-utils";

describe("media.format", () => {
  it("labels and tones the scan state", () => {
    expect(scanStatusLabel("pending")).toBe("Being checked");
    expect(scanStatusLabel("clean")).toBe("Ready");
    expect(scanStatusTone("clean")).toBe("success");
    expect(scanStatusTone("rejected")).toBe("danger");
  });

  it("labels and tones visibility and rights", () => {
    expect(visibilityLabel("client")).toBe("Clients");
    expect(visibilityLabel("internal")).toBe("Only the team");
    expect(visibilityTone("internal")).toBe("info");
    expect(rightsLabel("consent_obtained")).toBe("Consent given");
    expect(rightsLabel("consent_required")).toBe("Needs consent");
    expect(rightsTone("consent_required")).toBe("danger");
  });

  it("mirrors the GP-20 clearance rule", () => {
    expect(rightsClearedForClients("owned")).toBe(true);
    expect(rightsClearedForClients("licensed")).toBe(true);
    expect(rightsClearedForClients("consent_obtained")).toBe(true);
    expect(rightsClearedForClients("consent_required")).toBe(false);
  });

  it("knows which visibilities are client-facing", () => {
    expect(isClientFacing("internal")).toBe(false);
    expect(isClientFacing("client")).toBe(true);
    expect(isClientFacing("demo")).toBe(true);
  });

  it("names a photo or video by its caption, or by what it is", () => {
    expect(mediaName(mediaAssetFixture({ caption: "Lobby" }))).toBe("Lobby");
    expect(mediaName(mediaAssetFixture({ caption: null }))).toBe("Untitled photo");
    expect(mediaName(mediaAssetFixture({ caption: null, kind: "video" }))).toBe("Untitled video");
  });

  it("summarises the rights per kind, counting the consent still owed", () => {
    const items = [
      mediaAssetFixture({ rightsStatus: "consent_required" }),
      mediaAssetFixture({ rightsStatus: "licensed" }),
      mediaAssetFixture({ kind: "video", rightsStatus: "consent_obtained" }),
    ];
    expect(mediaRightsSummary(items)).toEqual([
      { kind: "image", count: 2, needConsent: 1 },
      { kind: "video", count: 1, needConsent: 0 },
    ]);
    expect(mediaRightsSummary([])).toEqual([]);
  });

  it("says what is cleared and what still needs a yes", () => {
    expect(mediaRightsText({ kind: "image", count: 11, needConsent: 0 })).toBe(
      "11 photos, cleared",
    );
    expect(mediaRightsText({ kind: "image", count: 1, needConsent: 0 })).toBe("1 photo, cleared");
    expect(mediaRightsText({ kind: "video", count: 2, needConsent: 1 })).toBe(
      "One video still needs a yes",
    );
    expect(mediaRightsText({ kind: "image", count: 9, needConsent: 3 })).toBe(
      "3 photos still need a yes",
    );
  });

  it("says whether a hotel's photos are cleared for the website", () => {
    const owned = mediaAssetFixture({ rightsStatus: "owned" });
    const owed = mediaAssetFixture({ kind: "video", rightsStatus: "consent_required" });
    expect(photoClearance([])).toBe("none");
    expect(photoClearance([mediaAssetFixture({ kind: "video", rightsStatus: "owned" })])).toBe(
      "none",
    );
    expect(photoClearance([owned, owed])).toBe("owed");
    expect(photoClearance([owned])).toBe("cleared");
  });
});

describe("mediaHeading", () => {
  const photo = mediaAssetFixture({ kind: "image" });
  const video = mediaAssetFixture({ kind: "video" });

  it("counts photos and videos apart, in words", () => {
    expect(mediaHeading([photo, photo, video])).toBe("Two photos and one video");
    expect(mediaHeading([photo])).toBe("One photo");
    expect(mediaHeading([video, video])).toBe("Two videos");
  });

  it("names the page while there is nothing to count", () => {
    expect(mediaHeading([])).toBe("Photos and film");
  });
});
