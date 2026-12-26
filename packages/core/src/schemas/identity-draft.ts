import {
  IDENTITY_ERRORS,
  identityDocumentRequest,
  type IdentityDocumentKind,
  type IdentityDocumentRequest,
} from "./identity-documents";

/*
 * An identity document as a form holds it before it is sent: a guest's own page and the team's form ask the same and
 * refuse the same (AC-10.9, D-393).
 */

export interface IdentityDraft {
  /** Empty until somebody chooses. */
  readonly kind: IdentityDocumentKind | "";
  readonly otherName: string;
  readonly reference: string;
  readonly issuingCountry: string;
  /** A day as YYYY-MM-DD, or empty. */
  readonly expiresOn: string;
  readonly hasConsent: boolean;
}

export type IdentityDraftField = keyof IdentityDraft;

/** Nothing said yet. */
export const EMPTY_IDENTITY_DRAFT: IdentityDraft = {
  ...{ kind: "", otherName: "", reference: "" },
  ...{ issuingCountry: "", expiresOn: "", hasConsent: false },
};

/** A passport says where it is from; what AMPM has no name for may too. */
export const asksIdentityCountry = (kind: IdentityDraft["kind"]): boolean =>
  kind === "passport" || kind === "other";

/** A voter ID never runs out. */
export const asksIdentityExpiry = (kind: IdentityDraft["kind"]): boolean =>
  kind !== "" && kind !== "voter_id";

export interface CheckedIdentity {
  /** What is sent; null while anything has to be put right. */
  readonly document: IdentityDocumentRequest | null;
  readonly faults: Readonly<Partial<Record<IdentityDraftField, string>>>;
}

/**
 * What a form sends of a document, or everything that has to be put right first, in words. What its kind does not ask
 * for is left out, whatever was typed before the kind was changed. `today` is the day in India.
 *
 * @example
 * checkIdentityDraft(EMPTY_IDENTITY_DRAFT, indiaDay(new Date())).faults.kind; // "Choose what kind of document it is"
 */
export function checkIdentityDraft(draft: IdentityDraft, today: string): CheckedIdentity {
  const { kind, otherName, reference, hasConsent } = draft;
  const issuingCountry = asksIdentityCountry(kind) ? draft.issuingCountry : null;
  const expiresOn = asksIdentityExpiry(kind) && draft.expiresOn !== "" ? draft.expiresOn : null;
  const sent = { kind, otherName, reference, issuingCountry, expiresOn, hasConsent };
  const { data, error } = identityDocumentRequest.safeParse(sent);
  const isUnnamed = kind === "other" && otherName.trim() === "";
  const faults = {
    ...Object.fromEntries((error?.issues ?? []).map(({ path, message }) => [path[0], message])),
    ...(kind === "" ? { kind: IDENTITY_ERRORS.kind } : {}),
    ...(isUnnamed ? { otherName: IDENTITY_ERRORS.otherName } : {}),
    ...(expiresOn !== null && expiresOn < today ? { expiresOn: IDENTITY_ERRORS.expired } : {}),
  };
  return { document: Object.keys(faults).length === 0 ? (data ?? null) : null, faults };
}
