import { describe, expect, it } from "vitest";

import { IDENTITY_ERRORS } from "./identity-documents";
import { checkIdentityDraft, EMPTY_IDENTITY_DRAFT, type IdentityDraft } from "./identity-draft";

const TODAY = "2026-12-26";
const PASSPORT: IdentityDraft = {
  ...EMPTY_IDENTITY_DRAFT,
  ...{ kind: "passport", reference: "a123", issuingCountry: " India ", hasConsent: true },
};

describe("a form's identity document", () => {
  it("is sent as the API takes it", () => {
    expect(checkIdentityDraft({ ...PASSPORT, expiresOn: TODAY }, TODAY)).toEqual({
      faults: {},
      document: {
        ...{ kind: "passport", otherName: null, reference: "A123", issuingCountry: "India" },
        ...{ expiresOn: TODAY, hasConsent: true },
      },
    });
  });

  it("says everything that is missing at once", () => {
    const { document, faults } = checkIdentityDraft(EMPTY_IDENTITY_DRAFT, TODAY);
    expect(document).toBeNull();
    const { kind, reference, consent: hasConsent } = IDENTITY_ERRORS;
    expect(faults).toEqual({ kind, reference, hasConsent });
  });

  it("asks for a name of what it has none for, and never takes an Aadhaar card by one (GP-41)", () => {
    const other: IdentityDraft = { ...PASSPORT, kind: "other" };
    expect(checkIdentityDraft(other, TODAY).faults).toEqual({
      otherName: IDENTITY_ERRORS.otherName,
    });
    const { faults } = checkIdentityDraft({ ...other, otherName: "Adhar" }, TODAY);
    expect(faults).toEqual({ otherName: IDENTITY_ERRORS.aadhaar });
  });

  it("takes none that has run out, and leaves out what its kind does not ask for", () => {
    const old = { ...PASSPORT, expiresOn: "2026-12-25" };
    expect(checkIdentityDraft(old, TODAY).faults).toEqual({ expiresOn: IDENTITY_ERRORS.expired });
    expect(checkIdentityDraft({ ...old, kind: "voter_id" }, TODAY)).toMatchObject({
      faults: {},
      document: { kind: "voter_id", issuingCountry: null, expiresOn: null },
    });
  });
});
