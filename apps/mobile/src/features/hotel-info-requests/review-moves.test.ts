import { canRemoveContributor, hasSubmission, reviewActionsFor, reviewStep } from "./review-moves";

describe("reviewActionsFor", () => {
  it("offers claim, request changes and reject on a submitted request", () => {
    expect(reviewActionsFor("submitted")).toEqual({
      claim: true,
      release: false,
      requestChanges: true,
      reject: true,
      reopen: false,
    });
  });

  it("offers release, request changes and reject while in review", () => {
    expect(reviewActionsFor("in_review")).toEqual({
      claim: false,
      release: true,
      requestChanges: true,
      reject: true,
      reopen: false,
    });
  });

  it("offers only reopen on a merged request", () => {
    expect(reviewActionsFor("merged")).toMatchObject({ reopen: true, claim: false, reject: false });
  });

  it("offers no move on a changes-requested, rejected or revoked request", () => {
    for (const status of ["changes_requested", "rejected", "revoked"] as const) {
      expect(reviewActionsFor(status)).toEqual({
        claim: false,
        release: false,
        requestChanges: false,
        reject: false,
        reopen: false,
      });
    }
  });
});

describe("canRemoveContributor", () => {
  it("allows removal while the request is open to its people", () => {
    expect(canRemoveContributor("submitted")).toBe(true);
    expect(canRemoveContributor("in_review")).toBe(true);
    expect(canRemoveContributor("changes_requested")).toBe(true);
  });

  it("forbids removal once the request is closed", () => {
    expect(canRemoveContributor("merged")).toBe(false);
    expect(canRemoveContributor("rejected")).toBe(false);
    expect(canRemoveContributor("revoked")).toBe(false);
  });
});

describe("hasSubmission", () => {
  it("is true once the request has been submitted at least once", () => {
    for (const status of [
      "submitted",
      "in_review",
      "changes_requested",
      "merged",
      "rejected",
    ] as const) {
      expect(hasSubmission(status)).toBe(true);
    }
  });

  it("is false for an open or revoked request", () => {
    expect(hasSubmission("open")).toBe(false);
    expect(hasSubmission("revoked")).toBe(false);
  });
});

describe("reviewStep", () => {
  it("counts from the hotel to our list, past the last step once it is there", () => {
    expect(reviewStep("open")).toBe(0);
    expect(reviewStep("changes_requested")).toBe(0);
    expect(reviewStep("submitted")).toBe(1);
    expect(reviewStep("in_review")).toBe(2);
    expect(reviewStep("merged")).toBe(4);
  });

  it("has no step for a form that goes no further", () => {
    expect(reviewStep("rejected")).toBeNull();
    expect(reviewStep("revoked")).toBeNull();
  });
});
