import {
  activityText,
  currentRequestOf,
  duplicateHintReasons,
  emailOutcomeText,
  expiryText,
  formModeNotice,
  infoRequestChaseLabel,
  infoRequestHotelName,
  infoRequestPhotoPermissionLabel,
  infoRequestPhotoPermissionTone,
  infoRequestStatusLabel,
  infoRequestStatusTone,
  proposedHotelText,
  requestChip,
  requestPlace,
  requestRowSummary,
  sectionsText,
} from "./info-requests.format";
import {
  duplicateHintFixture,
  newHotelRequestFixture,
  requestFullFixture,
  requestSummaryFixture,
} from "./info-requests.test-utils";

describe("a request's status", () => {
  it("reads every status in words, and gives the Hotel team's turn the needs-you chip", () => {
    expect(infoRequestStatusLabel("in_review")).toBe("Being read");
    expect(infoRequestStatusLabel("changes_requested")).toBe("Changes asked");
    expect(infoRequestStatusTone("submitted")).toBe("danger");
    expect(infoRequestStatusTone("open")).toBe("warning");
    expect(infoRequestStatusTone("merged")).toBe("success");
    expect(infoRequestStatusTone("revoked")).toBe("neutral");
  });

  it("splits a form the hotel has into not started and filling it in", () => {
    expect(requestChip({ status: "open", sectionsDone: 0 })).toEqual({
      label: "Not started",
      tone: "neutral",
    });
    expect(requestChip({ status: "open", sectionsDone: 3 })).toEqual({
      label: "Filling it in",
      tone: "info",
    });
    expect(requestChip({ status: "submitted", sectionsDone: 7 }).label).toBe("To read");
  });

  it("says how far a form is, when it last changed and where its hotel is", () => {
    const now = new Date("2026-12-21T10:00:00.000Z");
    const row = requestSummaryFixture({
      sectionsDone: 4,
      lastActivityAt: "2026-12-10T10:00:00.000Z",
    });
    expect(sectionsText(row)).toBe("4 of 7");
    expect(activityText(row, now)).toBe("Changed 10 Dec");
    expect(activityText({ ...row, isExpired: true }, now)).toBe("Link ended 24 Dec");
    expect(requestPlace(row)).toBe("Udaipur");
    expect(requestPlace(newHotelRequestFixture())).toBe("Jaisalmer, a new hotel");
  });

  it("names the catalogue hotel, or a new hotel's proposed name", () => {
    expect(infoRequestHotelName(requestSummaryFixture())).toBe("The Lakeside Palace");
    expect(infoRequestHotelName(newHotelRequestFixture())).toBe("The Desert Fort");
  });

  it("states a new hotel's proposed identity, and nothing for a catalogue hotel", () => {
    expect(proposedHotelText(newHotelRequestFixture())).toBe(
      "The Desert Fort, Jaisalmer, https://desert-fort.example",
    );
    // A website only when staff gave one (D-192).
    expect(proposedHotelText(newHotelRequestFixture({ proposedWebAddress: null }))).toBe(
      "The Desert Fort, Jaisalmer",
    );
    expect(proposedHotelText(requestSummaryFixture())).toBeNull();
  });

  it("summarises a row for a screen reader, test and expiry included", () => {
    const row = requestSummaryFixture({ isTest: true, isExpired: true });
    expect(requestRowSummary(row)).toBe(
      "HIR-2026-0001, The Lakeside Palace, Udaipur, with the hotel, its link has ended, a test",
    );
  });

  it("names each TW-99 chase bucket in words", () => {
    expect(infoRequestChaseLabel("no_code")).toBe("Not opened in a week");
    expect(infoRequestChaseLabel("in_progress")).toBe("Being read");
    expect(infoRequestChaseLabel("expiring_soon")).toBe("Link ends soon");
    expect(infoRequestChaseLabel("expired")).toBe("Link ended");
  });
});

describe("expiryText", () => {
  it("says until when a live link works, or since when it has not", () => {
    expect(expiryText(requestSummaryFixture())).toBe("The link works until 24 December 2026");
    expect(expiryText(requestSummaryFixture({ isExpired: true }))).toBe(
      "The link ended on 24 December 2026",
    );
  });

  it("says a stopped link was stopped, and a finished one no longer opens", () => {
    const revoked = requestSummaryFixture({
      status: "revoked",
      revokedAt: "2026-11-25T09:00:00.000Z",
    });
    expect(expiryText(revoked)).toBe("The link was stopped on 25 November 2026");
    expect(expiryText(requestSummaryFixture({ status: "rejected" }))).toBe(
      "The link no longer opens the form",
    );
  });
});

describe("currentRequestOf", () => {
  it("is the live request, else the latest", () => {
    const merged = requestSummaryFixture({ id: "a", status: "merged" });
    const open = requestSummaryFixture({ id: "b", status: "open" });
    expect(currentRequestOf([merged, open])?.id).toBe("b");
    expect(currentRequestOf([merged])?.id).toBe("a");
    expect(currentRequestOf([])).toBeNull();
  });
});

describe("formModeNotice", () => {
  it("says forms are off and nothing reaches a hotel", () => {
    expect(formModeNotice("off", false)).toMatchObject({
      title: "Hotel forms are off",
      kind: "warning",
    });
  });

  it("says a test is emailed while forms are being tested, and another is not", () => {
    expect(formModeNotice("test_only", true).description).toMatch(
      /its link opens the form and can be emailed/,
    );
    expect(formModeNotice("test_only", false).description).toMatch(/not emailed/);
  });

  it("says forms are on and the link can be emailed", () => {
    expect(formModeNotice("on", false)).toMatchObject({ kind: "success" });
    expect(formModeNotice("on", false).description).toMatch(/we can email it for you/);
  });
});

describe("emailOutcomeText", () => {
  it("names where a queued link goes, and why another was not emailed", () => {
    expect(emailOutcomeText("queued", requestFullFixture())).toBe(
      "Emailed to sales@lakeside.example.",
    );
    expect(emailOutcomeText("queued", requestSummaryFixture())).toBe("Emailed to the hotel.");
    expect(emailOutcomeText("mode_off", requestFullFixture())).toMatch(/forms are off/);
    expect(emailOutcomeText("mode_test_only", requestFullFixture())).toMatch(/only test forms/);
    expect(emailOutcomeText("failed", requestFullFixture())).toMatch(/did not go/);
    expect(emailOutcomeText("not_requested", requestFullFixture())).toBe("Not emailed.");
  });
});

describe("duplicateHintReasons", () => {
  it("says why a hotel is a hint, a shared host as weak, and a removed hotel as removed", () => {
    expect(duplicateHintReasons(duplicateHintFixture({ reasons: ["name", "web_address"] }))).toBe(
      "Same name, Same web address",
    );
    expect(
      duplicateHintReasons(duplicateHintFixture({ reasons: ["website_host"], sharedHost: true })),
    ).toBe("Same website host, shared by several hotels");
    expect(
      duplicateHintReasons(
        duplicateHintFixture({ reasons: ["name_variant"], deletedAt: "2026-11-01T10:00:00.000Z" }),
      ),
    ).toBe("Same as one of its other names, Removed 1 November 2026");
  });
});

describe("the submitter's 7.5 on the review's chip", () => {
  it("reads a withdrawn Yes as withdrawn, as a warning", () => {
    expect(infoRequestPhotoPermissionLabel("withdrawn")).toBe("Photo permission taken back");
    expect(infoRequestPhotoPermissionTone("withdrawn")).toBe("warning");
    expect(infoRequestPhotoPermissionLabel("yes")).toBe("We may show their photos");
  });
});
