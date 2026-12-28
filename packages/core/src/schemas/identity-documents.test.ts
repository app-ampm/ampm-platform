import { describe, expect, it } from "vitest";

import {
  householdIdentity,
  IDENTITY_ERRORS,
  identityDocumentRequest,
  identityOpenRequest,
  isAadhaar,
  type IdentityDocumentInput,
} from "./identity-documents";

const PASSPORT: IdentityDocumentInput = {
  kind: "passport",
  otherName: null,
  reference: "k71z",
  issuingCountry: "India",
  expiresOn: "2031-04-02",
  hasConsent: true,
};

const refusals = (sent: object): string[] => {
  const read = identityDocumentRequest.safeParse({ ...PASSPORT, ...sent });
  return read.success ? [] : read.error.issues.map(({ message }) => message);
};

describe("a guest's identity document (AC-10.9)", () => {
  it("takes a passport, a voter ID or a driving licence, and keeps four characters of its number", () => {
    expect(identityDocumentRequest.parse(PASSPORT)).toEqual({ ...PASSPORT, reference: "K71Z" });
    expect(refusals({ kind: "voter_id" })).toEqual([]);
    expect(refusals({ kind: "driving_licence", expiresOn: null, issuingCountry: " " })).toEqual([]);
  });

  it.each(["aadhaar", "Aadhar card", "adhaar", "ADHAR", "आधार कार्ड", "UIDAI letter"])(
    "refuses an Aadhaar card, called %s, and says what to send",
    (words) => {
      expect(isAadhaar(words)).toBe(true);
      expect(refusals({ kind: words })).toEqual([IDENTITY_ERRORS.aadhaar]);
      expect(refusals({ kind: "other", otherName: words })).toEqual([IDENTITY_ERRORS.aadhaar]);
    },
  );

  it("does not take another word for one", () => {
    for (const words of ["Radar licence", "PAN card", "Employee card", "Madhav’s card"]) {
      expect(isAadhaar(words), words).toBe(false);
    }
  });

  it("never takes a whole number, with a made-up one of twelve digits", () => {
    for (const reference of ["0000 1111 2222", "000011112222", "12", "12 4", "१२३४"]) {
      expect(refusals({ reference }), reference).toEqual([IDENTITY_ERRORS.reference]);
    }
  });

  it("asks what another kind is, and forgets the words of a kind it knows", () => {
    expect(refusals({ kind: "other" })).toEqual([IDENTITY_ERRORS.otherName]);
    const pan = identityDocumentRequest.parse({
      ...PASSPORT,
      kind: "other",
      otherName: "PAN card",
    });
    expect(pan.otherName).toBe("PAN card");
    const known = identityDocumentRequest.parse({ ...PASSPORT, otherName: "PAN card" });
    expect(known.otherName).toBeNull();
  });

  it("keeps none without a yes", () => {
    expect(refusals({ hasConsent: false })).toEqual([IDENTITY_ERRORS.consent]);
  });

  it("lists that one is there, and leaves out what only its opening says", () => {
    const id = "0192f3a0-7d3e-7b1a-9c2f-0000000000a1";
    const item = {
      id,
      guestId: id,
      kind: "passport",
      otherName: null,
      sentBy: "guest",
      sentAt: "2027-01-02T10:00:00.000Z",
      way: "granted",
    };
    const sent = { ...item, reference: "K71Z", issuingCountry: "India", expiresOn: "2031-04-02" };
    expect(householdIdentity.parse({ isAsked: true, canAdd: true, items: [sent] }).items).toEqual([
      { ...item, asksWhy: false },
    ]);
  });

  it("opens with a reason or none", () => {
    expect(identityOpenRequest.parse({ reason: " " })).toEqual({ reason: null });
    expect(identityOpenRequest.safeParse({ reason: "x".repeat(201) }).success).toBe(false);
  });
});
