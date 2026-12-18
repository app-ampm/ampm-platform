import { z } from "zod";

/*
 * Consent to the privacy notice and the terms (D-231, AUTH-01/-02, W-13). The versions in force are the
 * Super Admin's configuration `legal.versions`; a person whose last acceptance is behind either one is
 * asked again after signing in, and each acceptance is kept as its own row.
 */

/** A version of a legal text, as the configuration names it ("2026-10"). */
export const legalVersion = z.string().trim().min(1).max(32);

/**
 * Configuration `legal.versions` (D-231, W-13: AMPM decides the wording): the privacy notice's and the
 * terms' versions in force. Changing one is how a new text is rolled out: everyone is asked again.
 */
export const legalVersions = z.object({ privacy: legalVersion, terms: legalVersion });
export type LegalVersions = z.infer<typeof legalVersions>;

/** The versions in force, the signed-in person's last accepted ones, and whether they must accept. */
export const legalConsentStatus = z
  .object({
    privacyVersion: legalVersion,
    termsVersion: legalVersion,
    acceptedPrivacyVersion: legalVersion.nullable(),
    acceptedTermsVersion: legalVersion.nullable(),
    required: z.boolean(),
  })
  .strict();
export type LegalConsentStatus = z.infer<typeof legalConsentStatus>;

/**
 * Accepting the versions the screen showed. The API refuses versions no longer in force (409), so a
 * person never accepts a text they were not shown.
 *
 * @example
 * legalConsentRequest.parse({ privacyVersion: "2026-10", termsVersion: "2026-10" });
 */
export const legalConsentRequest = z
  .object({ privacyVersion: legalVersion, termsVersion: legalVersion })
  .strict();
export type LegalConsentRequest = z.infer<typeof legalConsentRequest>;

/** The 409 when the versions changed while the screen was open. */
export const LEGAL_CONSENT_STALE =
  "The privacy notice or terms changed. Read them again, then accept.";

/**
 * Whether a person must accept again: they never accepted, or either version moved on.
 *
 * @example
 * legalConsentRequired({ privacy: "2026-12", terms: "2026-10" }, { privacyVersion: "2026-10", termsVersion: "2026-10" }); // true
 */
export function legalConsentRequired(
  current: { readonly privacy: string; readonly terms: string },
  accepted: { readonly privacyVersion: string; readonly termsVersion: string } | null,
): boolean {
  if (!accepted) return true;
  return accepted.privacyVersion !== current.privacy || accepted.termsVersion !== current.terms;
}
