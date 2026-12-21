import {
  contributorExportFilename,
  contributorState,
  contributorSummary,
  correctionDraftOf,
  correctionErrors,
  correctionOf,
  maskedText,
  maskReasonError,
  requestName,
} from "./contributors.format";
import { contributorFixture } from "./hotel-intake-admin.test-utils";

describe("contributors.format", () => {
  it("names a contributor's state and reads the row as one phrase", () => {
    expect(contributorState(contributorFixture())).toBe("active");
    expect(contributorState(contributorFixture({ removedAt: "2026-11-04T00:00:00Z" }))).toBe(
      "removed",
    );
    const masked = contributorFixture({
      maskedAt: "2026-11-05T00:00:00Z",
      removedAt: "2026-11-05T00:00:00Z",
      fullName: "",
      designation: "",
      phone: "",
    });
    expect(contributorState(masked)).toBe("masked");
    expect(contributorSummary(contributorFixture())).toBe(
      "Asha Rao, Front office manager, Hotel Lake View, HIR-0042, On the form",
    );
    const asked = { removalRequestedAt: "2026-11-03T00:00:00Z" };
    expect(contributorState(contributorFixture(asked))).toBe("asked");
    expect(
      contributorState(contributorFixture({ ...asked, removedAt: "2026-11-04T00:00:00Z" })),
    ).toBe("asked");
    expect(contributorState({ ...masked, ...asked })).toBe("masked");
    expect(contributorSummary(masked)).toBe("Details cleared, Hotel Lake View, HIR-0042, Cleared");
  });

  it("names the form by its number, and says when it is a test", () => {
    expect(requestName(contributorFixture())).toBe("HIR-0042");
    expect(requestName(contributorFixture({ isTest: true }))).toBe("HIR-0042, a test");
  });

  it("names the export by the request and the day, never the person", () => {
    expect(contributorExportFilename("HIR-0042", "2026-12-16T09:00:00.000Z")).toBe(
      "hotel-contributor-HIR-0042-2026-12-16.json",
    );
  });

  it("sends only what a correction changed, and checks it by the contract's rules", () => {
    const row = contributorFixture();
    const draft = correctionDraftOf(row);
    expect(correctionOf(row, draft)).toBeNull();
    expect(correctionOf(row, { ...draft, designation: " General manager " })).toEqual({
      designation: "General manager",
    });
    expect(correctionErrors({ phone: "98" }).errors.phone).toBeDefined();
    expect(correctionErrors({ designation: "General manager" })).toEqual({ errors: {} });
  });

  it("asks for a mask's reason and says what masking cleared", () => {
    expect(maskReasonError(" ")).toBeDefined();
    expect(maskReasonError("Asked by email to be removed")).toBeUndefined();
    expect(maskedText({ challenges: 2, consents: 1, corrections: 0, changes: 3 })).toBe(
      "Cleared 2 codes, 1 consent, 0 corrections and 3 changes",
    );
  });
});
