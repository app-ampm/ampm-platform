import { describe, expect, it } from "vitest";

import {
  designCreateRequest,
  designListItem,
  designUpdateRequest,
  designVersionCreateRequest,
  designVersionUpdateRequest,
} from "./designs";
import { teamPictureCreateRequest, teamPictureUpdateRequest } from "./record-pictures";
import { versionShareRequest } from "./shown-versions";

const ID = "0192f3a0-7d3e-7b1a-9c2f-000000000001";
const DESIGN = { title: "Sangeet décor", category: "render", ownerUserId: ID };

describe("beginning and changing a design", () => {
  it("is for the whole wedding, with no brief, until it says otherwise", () => {
    expect(designCreateRequest.parse(DESIGN)).toEqual({ ...DESIGN, functionId: null, brief: null });
  });

  it("needs a name, a kind and somebody to work on it", () => {
    expect(designCreateRequest.safeParse({ ...DESIGN, title: "  " }).success).toBe(false);
    expect(designCreateRequest.safeParse({ ...DESIGN, category: "cake" }).success).toBe(false);
    expect(designCreateRequest.safeParse({ title: "A", category: "render" }).success).toBe(false);
  });

  it("takes no status and nothing about the family from a request", () => {
    expect(designCreateRequest.safeParse({ ...DESIGN, status: "approved" }).success).toBe(false);
    expect(designUpdateRequest.safeParse({ isShownToFamily: true }).success).toBe(false);
  });

  it("changes only what is sent, and something has to be", () => {
    expect(designUpdateRequest.parse({ functionId: null })).toEqual({ functionId: null });
    expect(designUpdateRequest.safeParse({}).success).toBe(false);
  });
});

describe("a version and its pictures", () => {
  it("starts with no words, and an empty box is none", () => {
    expect(designVersionCreateRequest.parse({})).toEqual({ summary: null });
    expect(designVersionUpdateRequest.parse({ summary: "  " })).toEqual({ summary: null });
  });

  it("is AMPM's own picture unless it says otherwise", () => {
    const picture = { mimeType: "image/jpeg", sizeBytes: 1200 };
    expect(teamPictureCreateRequest.parse(picture).rightsStatus).toBe("owned");
    expect(teamPictureUpdateRequest.safeParse({}).success).toBe(false);
  });

  it("says nothing of who sees a picture: that follows its version", () => {
    expect(teamPictureUpdateRequest.safeParse({ visibility: "client" }).success).toBe(false);
  });

  it("is shared by the usual day, or one AMPM chooses", () => {
    expect(versionShareRequest.parse({})).toEqual({});
    expect(versionShareRequest.safeParse({ answerBy: "13 November" }).success).toBe(false);
  });
});

it("a design on a list is refused with a field nobody named", () => {
  const item = {
    id: ID,
    title: "Mandap",
    category: "render",
    function: null,
    status: "briefing",
    owner: { id: ID, name: "Ishaan" },
    brief: null,
    isShownToFamily: false,
    unansweredCount: 0,
    updatedAt: "2026-12-23T10:00:00.000Z",
    current: null,
  };
  expect(designListItem.safeParse(item).success).toBe(true);
  expect(designListItem.safeParse({ ...item, internalNotes: "x" }).success).toBe(false);
});
