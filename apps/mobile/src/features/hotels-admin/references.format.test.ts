import {
  pastWeddingsHeading,
  referenceConsentChip,
  referenceGuests,
  referencesClientView,
  referenceTitle,
  referenceVisibilityChip,
  shownSummary,
  weddingsConsentText,
} from "./references.format";
import { CONSENT_DOCUMENT_ID, weddingReferenceFixture } from "./hotels-admin.test-utils";

const consented = weddingReferenceFixture({ consentDocumentId: CONSENT_DOCUMENT_ID });
const shown = weddingReferenceFixture({
  consentDocumentId: CONSENT_DOCUMENT_ID,
  clientVisible: true,
});

describe("references.format", () => {
  it("names a reference by its year and counts its guests", () => {
    expect(referenceTitle(weddingReferenceFixture())).toBe("2024 wedding");
    expect(referenceGuests(weddingReferenceFixture({ guestCount: 1200 }))).toBe("1,200 guests");
    expect(referenceGuests(weddingReferenceFixture({ guestCount: 1 }))).toBe("1 guest");
    expect(referenceGuests(weddingReferenceFixture({ guestCount: null }))).toBe(
      "Guest count not given",
    );
  });

  it("says in words whether clients see it and whether consent is on file", () => {
    expect(referenceVisibilityChip(weddingReferenceFixture())).toEqual({
      label: "Only the team",
      tone: "info",
    });
    expect(referenceVisibilityChip(shown)).toEqual({ label: "Clients see it", tone: "success" });
    expect(referenceConsentChip(weddingReferenceFixture())).toEqual({
      label: "Needs consent",
      tone: "danger",
    });
    expect(referenceConsentChip(consented)).toEqual({ label: "Consent given", tone: "success" });
  });

  it("counts what clients see, what is ready to show and what still waits for consent", () => {
    const view = referencesClientView([weddingReferenceFixture(), consented, shown]);
    expect(view).toEqual({ shown: 1, total: 3, ready: 1, awaitingConsent: 1 });
    expect(shownSummary(view)).toBe("Clients see 1 of 3");
    expect(shownSummary(referencesClientView([weddingReferenceFixture()]))).toBe(
      "Clients see none of these yet",
    );
  });

  it("titles the list with how many weddings there are", () => {
    expect(pastWeddingsHeading(0)).toBe("Past weddings");
    expect(pastWeddingsHeading(1)).toBe("One past wedding");
    expect(pastWeddingsHeading(4)).toBe("Four past weddings");
  });

  it("sums up the consents for the hotel's photos card", () => {
    expect(weddingsConsentText([])).toBeNull();
    expect(weddingsConsentText([weddingReferenceFixture(), consented])).toEqual({
      text: "One past wedding still needs a yes",
      isDone: false,
    });
    expect(weddingsConsentText([consented])).toEqual({
      text: "1 past wedding, the family said yes",
      isDone: true,
    });
    expect(weddingsConsentText([consented, shown])?.text).toBe(
      "2 past weddings, families said yes",
    );
  });
});
