import { describe, expect, it } from "vitest";

import { isSubjectFit, mediaAssetView, mediaSubjectUpdateRequest } from "./media";

/*
 * A hotel photo's purpose and the row it shows (D-200): a subject only with purpose room or venue, and of
 * that kind; and the staff view of a photo a merge adopted, which has no staff uploader.
 */

const ROW_ID = "0192f1a0-0000-7000-8000-0000000000c1";

describe("isSubjectFit", () => {
  it("takes a room photo of a room, a venue photo of a venue, and any purpose without a row", () => {
    expect(isSubjectFit({ purpose: "room", subjectType: "room", subjectId: ROW_ID })).toBe(true);
    expect(isSubjectFit({ purpose: "venue", subjectType: "venue", subjectId: ROW_ID })).toBe(true);
    expect(isSubjectFit({ purpose: "dining" })).toBe(true);
    expect(isSubjectFit({ purpose: "room", subjectType: null, subjectId: null })).toBe(true);
  });

  it("refuses a row of the other kind, a row for another purpose, and half a subject", () => {
    expect(isSubjectFit({ purpose: "room", subjectType: "venue", subjectId: ROW_ID })).toBe(false);
    expect(isSubjectFit({ purpose: "dining", subjectType: "venue", subjectId: ROW_ID })).toBe(
      false,
    );
    expect(isSubjectFit({ purpose: "room", subjectType: "room" })).toBe(false);
    expect(isSubjectFit({ purpose: "room", subjectId: ROW_ID })).toBe(false);
  });
});

describe("mediaSubjectUpdateRequest", () => {
  it("names the row on a refused subject, and refuses a field it does not know", () => {
    const refused = mediaSubjectUpdateRequest.safeParse({
      purpose: "amenity",
      subjectType: "room",
      subjectId: ROW_ID,
    });
    expect(refused.error?.issues[0]?.path).toEqual(["subjectId"]);
    expect(mediaSubjectUpdateRequest.safeParse({ purpose: "room", caption: "x" }).success).toBe(
      false,
    );
    expect(mediaSubjectUpdateRequest.parse({ purpose: "floor_plan" })).toEqual({
      purpose: "floor_plan",
    });
  });
});

describe("mediaAssetView", () => {
  it("reads an adopted form photo with no uploader, its purpose and its row", () => {
    const view = mediaAssetView.parse({
      id: ROW_ID,
      ownerType: "hotel",
      ownerId: ROW_ID,
      kind: "image",
      mimeType: "image/jpeg",
      sizeBytes: 1024,
      scanStatus: "clean",
      caption: null,
      sortOrder: null,
      visibility: "client",
      rightsStatus: "licensed",
      consentSourceProjectId: null,
      consentDocumentId: null,
      uploadedBy: null,
      purpose: "room",
      subjectType: "room",
      subjectId: ROW_ID,
      createdAt: "2026-12-15T10:00:00.000Z",
    });
    expect(view).toMatchObject({ uploadedBy: null, purpose: "room", subjectId: ROW_ID });
  });
});
