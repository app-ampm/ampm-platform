import { capitalised, countWord, figureText, type WeddingReferenceView } from "@ampm/core";
import type { StatusTone } from "@ampm/ui";

/*
 * The words of the staff Past weddings tab (TW-22): a wedding the hotel has held, whether its couple's
 * consent is on file, and whether clients see it (GP-20). Pure; tested beside it.
 */

export interface ReferenceChip {
  readonly label: string;
  readonly tone: StatusTone;
}

/** "2024 wedding": a past wedding has no name of its own, so its year names it. */
export function referenceTitle(reference: WeddingReferenceView): string {
  return `${reference.eventYear} wedding`;
}

/** "320 guests", or what is missing. */
export function referenceGuests(reference: WeddingReferenceView): string {
  const count = reference.guestCount;
  if (count === null) return "Guest count not given";
  return count === 1 ? "1 guest" : `${figureText(count)} guests`;
}

/** Whether clients see the wedding on the hotel's page. */
export function referenceVisibilityChip(reference: WeddingReferenceView): ReferenceChip {
  return reference.clientVisible
    ? { label: "Clients see it", tone: "success" }
    : { label: "Only the team", tone: "info" };
}

/** Whether the couple's consent is on file: without it the wedding can never be shown (GP-20). */
export function referenceConsentChip(reference: WeddingReferenceView): ReferenceChip {
  return reference.consentDocumentId
    ? { label: "Consent given", tone: "success" }
    : { label: "Needs consent", tone: "danger" };
}

export interface ReferencesClientView {
  readonly shown: number;
  readonly total: number;
  /** Weddings not shown whose consent is on file: ready to show when staff choose to. */
  readonly ready: number;
  /** Weddings still waiting for the couple's consent. */
  readonly awaitingConsent: number;
}

/** The side card's counts: what clients see today and what could follow. */
export function referencesClientView(
  references: readonly WeddingReferenceView[],
): ReferencesClientView {
  const shown = references.filter((r) => r.clientVisible).length;
  const ready = references.filter((r) => !r.clientVisible && r.consentDocumentId).length;
  const awaitingConsent = references.filter((r) => !r.consentDocumentId).length;
  return { shown, total: references.length, ready, awaitingConsent };
}

/** "Clients see 2 of 5", or "Clients see none of these yet". */
export function shownSummary(view: ReferencesClientView): string {
  if (view.shown === 0) return "Clients see none of these yet";
  return `Clients see ${view.shown} of ${view.total}`;
}

/** The heading of the list: "Four past weddings", "One past wedding", "Past weddings". */
export function pastWeddingsHeading(count: number): string {
  if (count === 0) return "Past weddings";
  return `${capitalised(countWord(count))} past ${count === 1 ? "wedding" : "weddings"}`;
}

/**
 * The past weddings' line in the hotel's checklist: "7 past weddings, families said yes", or how many still
 * need a yes; null without any.
 */
export function weddingsConsentText(
  references: readonly WeddingReferenceView[],
): { readonly text: string; readonly isDone: boolean } | null {
  if (references.length === 0) return null;
  const { total, awaitingConsent } = referencesClientView(references);
  if (awaitingConsent > 0) {
    const noun = awaitingConsent === 1 ? "past wedding still needs" : "past weddings still need";
    return { text: `${capitalised(countWord(awaitingConsent))} ${noun} a yes`, isDone: false };
  }
  return {
    text:
      total === 1
        ? "1 past wedding, the family said yes"
        : `${total} past weddings, families said yes`,
    isDone: true,
  };
}
