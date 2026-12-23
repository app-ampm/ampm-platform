import { describe, expect, it } from "vitest";

import {
  areWordsWhole,
  invitationCreateRequest,
  invitationUpdateRequest,
  invitationVersionCreateRequest,
  invitationVersionUpdateRequest,
} from "./invitations";

const SUITE = { title: "Invitation suite", type: "invitation", channels: ["whatsapp", "print"] };
const TEXT = "We invite you to the wedding of Rhea and Aarav.";

describe("beginning and changing an invitation", () => {
  it("has no design until it is given one", () => {
    expect(invitationCreateRequest.parse(SUITE)).toEqual({ ...SUITE, designId: null });
  });

  it("needs a name, a kind and at least one way to go out, each once", () => {
    const refused = [
      { ...SUITE, title: " " },
      { ...SUITE, type: "menu" },
      { ...SUITE, channels: [] },
      { ...SUITE, channels: ["print", "print"] },
      { ...SUITE, channels: ["pigeon"] },
    ];
    for (const request of refused) {
      expect(invitationCreateRequest.safeParse(request).success).toBe(false);
    }
  });

  it("takes nothing about where it stands, or about sending it, from a request", () => {
    for (const field of ["status", "scheduledAt", "sentAt", "recipients"]) {
      expect(invitationCreateRequest.safeParse({ ...SUITE, [field]: "sent" }).success).toBe(false);
    }
    expect(invitationUpdateRequest.safeParse({}).success).toBe(false);
  });
});

describe("the words of a version", () => {
  const words = (...sides: string[]) => ({ words: sides.map((side) => ({ side, text: TEXT })) });
  const isTaken = (body: object): boolean => invitationVersionCreateRequest.safeParse(body).success;

  it("are one text for everyone, or one for each side, and may still be missing", () => {
    expect([words(), words("both"), words("bride"), words("bride", "groom")].every(isTaken)).toBe(
      true,
    );
    expect([words("both", "bride"), words("bride", "bride")].some(isTaken)).toBe(false);
    expect(isTaken({ words: [{ side: "both", text: "  " }] })).toBe(false);
  });

  it("begin a version empty, with no pictures brought over, unless they are asked for", () => {
    expect(invitationVersionCreateRequest.parse({})).toEqual({
      summary: null,
      words: [],
      picturesFrom: "nothing",
    });
  });

  it("change on their own, without the summary", () => {
    expect(invitationVersionUpdateRequest.parse(words("both"))).toEqual(words("both"));
    expect(invitationVersionUpdateRequest.safeParse({}).success).toBe(false);
  });

  it("are whole once everyone is written to", () => {
    expect(areWordsWhole([{ side: "both" }])).toBe(true);
    expect(areWordsWhole([{ side: "bride" }, { side: "groom" }])).toBe(true);
    expect(areWordsWhole([{ side: "groom" }])).toBe(false);
    expect(areWordsWhole([])).toBe(false);
  });
});
