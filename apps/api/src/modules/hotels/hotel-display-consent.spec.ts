import { describe, expect, it } from "vitest";

import { permitsDisplay, reviewPhotoPermission } from "./hotel-display-consent.js";

const at = new Date("2026-12-16T08:00:00.000Z");

describe("how staff read a submitter's 7.5 (plan §9.3)", () => {
  it("lets only a Yes not taken back show photos", () => {
    expect(permitsDisplay({ granted: true, withdrawnAt: null })).toBe(true);
    expect(permitsDisplay({ granted: true, withdrawnAt: at })).toBe(false);
    expect(permitsDisplay({ granted: false, withdrawnAt: null })).toBe(false);
    expect(permitsDisplay(null)).toBe(false);
    expect(permitsDisplay(undefined)).toBe(false);
  });

  it("reads none, no, yes and a withdrawn Yes for the review's chip", () => {
    expect(reviewPhotoPermission(null)).toBe("none");
    expect(reviewPhotoPermission({ granted: false, withdrawnAt: null })).toBe("no");
    expect(reviewPhotoPermission({ granted: false, withdrawnAt: at })).toBe("no");
    expect(reviewPhotoPermission({ granted: true, withdrawnAt: null })).toBe("yes");
    expect(reviewPhotoPermission({ granted: true, withdrawnAt: at })).toBe("withdrawn");
  });
});
