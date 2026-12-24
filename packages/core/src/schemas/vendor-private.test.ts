import { describe, expect, it } from "vitest";

import {
  VENDOR_EMAIL_REFUSAL,
  VENDOR_PHONE_REFUSAL,
  vendorBankDetails,
  vendorContactRequest,
  vendorNotesRequest,
} from "./vendor-private";

describe("a vendor's private parts, as requests carry them (AC-08.5, D-328)", () => {
  it("keeps a phone in full and an email in small letters, and clears what is left empty", () => {
    expect(
      vendorContactRequest.parse({
        contactName: " Studio desk ",
        phone: "98765 43210",
        email: " Desk@MonsoonFrames.example ",
      }),
    ).toEqual({
      contactName: "Studio desk",
      phone: "+919876543210",
      email: "desk@monsoonframes.example",
    });
    expect(vendorContactRequest.parse({ contactName: "", phone: "", email: " " })).toEqual({
      contactName: null,
      phone: null,
      email: null,
    });
  });

  it("says what to type instead of a phone or an email it can't keep", () => {
    const { error } = vendorContactRequest.safeParse({
      contactName: null,
      phone: "ext 12",
      email: "desk",
    });
    expect(error?.issues.map(({ path, message }) => [path[0], message])).toEqual([
      ["phone", VENDOR_PHONE_REFUSAL],
      ["email", VENDOR_EMAIL_REFUSAL],
    ]);
  });

  it("takes the whole of the contact or of the notes, never a part", () => {
    expect(vendorContactRequest.safeParse({ phone: null }).success).toBe(false);
    expect(vendorNotesRequest.safeParse({ internalRating: 4 }).success).toBe(false);
  });

  it("rates from one to five in whole steps, or not at all", () => {
    const rated = (internalRating: number | null) =>
      vendorNotesRequest.safeParse({ internalRating, internalNotes: "" }).success;
    expect([null, 1, 5].map(rated)).toEqual([true, true, true]);
    expect([0, 6, 3.5].map(rated)).toEqual([false, false, false]);
  });

  it("answers with when the bank details came, never with where they are kept", () => {
    const paper = { versionNumber: 1, addedAt: "2026-12-23T06:00:00.000Z" };
    expect(vendorBankDetails.safeParse({ paper }).success).toBe(true);
    expect(vendorBankDetails.safeParse({ paper: null }).success).toBe(true);
    expect(vendorBankDetails.safeParse({ paper: { ...paper, documentId: "x" } }).success).toBe(
      false,
    );
  });
});
