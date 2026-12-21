import { describe, expect, it } from "vitest";

import { hotelFormRevisionAnswersOf } from "./hotel-form-revision";
import { hotelInfoRequestSubmissionView } from "./hotel-info-request-submission";

/*
 * The read-only submission view (plan §4.6, Slice 8b): it carries the submitted revision in the shared
 * shape, the two header chips, the contributors and the corrections, and nothing more (strict).
 */

const REQUEST_ID = "0192f1a0-0000-7000-8000-0000000000b1";
const PERSON_ID = "0192f1a0-0000-7000-8000-0000000000c1";
const CORRECTION_ID = "0192f1a0-0000-7000-8000-0000000000d1";
const FILE_ID = "0192f1a0-0000-7000-8000-0000000000f1";

function submission() {
  return {
    requestId: REQUEST_ID,
    revision: 1,
    submittedAt: "2026-12-01T10:00:00.000Z",
    answers: hotelFormRevisionAnswersOf({}),
    photoPermission: "yes" as const,
    mobileChecked: false,
    contributors: [
      {
        id: PERSON_ID,
        fullName: "Asha Rao",
        designation: "Sales",
        mobileChecked: false,
        removalRequestedAt: null,
      },
    ],
    corrections: [
      {
        id: CORRECTION_ID,
        message: "The ballroom capacity is wrong.",
        createdAt: "2026-12-02T09:00:00.000Z",
        handledAt: null,
      },
    ],
    files: [
      {
        id: FILE_ID,
        slot: "fact_sheet" as const,
        rowId: null,
        name: "fact-sheet.pdf",
        caption: null,
        kind: "pdf" as const,
        sizeBytes: 2048,
        keptAs: "document" as const,
        uploadedBy: "Asha Rao",
        storedAt: "2026-12-01T09:00:00.000Z",
        isRemoved: false,
      },
    ],
  };
}

describe("hotelInfoRequestSubmissionView", () => {
  it("accepts the revision answers, chips, contributors and corrections", () => {
    expect(hotelInfoRequestSubmissionView.parse(submission())).toMatchObject({
      revision: 1,
      photoPermission: "yes",
      mobileChecked: false,
    });
  });

  it("rejects an unknown field at the top (strict: no answer leaks in)", () => {
    expect(() =>
      hotelInfoRequestSubmissionView.parse({ ...submission(), recipientEmail: "a@b.example" }),
    ).toThrow();
  });

  it("rejects a contributor carrying anything beyond the four fields", () => {
    const base = submission();
    expect(() =>
      hotelInfoRequestSubmissionView.parse({
        ...base,
        contributors: [{ ...base.contributors[0], phone: "+919000000000" }],
      }),
    ).toThrow();
  });

  it("rejects a file carrying its keys or checksum (strict)", () => {
    const base = submission();
    expect(() =>
      hotelInfoRequestSubmissionView.parse({
        ...base,
        files: [{ ...base.files[0], storageKey: "hotel_info_request/x" }],
      }),
    ).toThrow();
  });
});
