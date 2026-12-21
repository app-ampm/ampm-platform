import { useState } from "react";
import { useAcceptLegalConsent } from "@ampm/api-client";
import type { LegalConsentStatus } from "@ampm/core";
import { Button, Checkbox, Link, Stack } from "@ampm/ui";

import { InlineAlert } from "@/features/auth/inline-alert";
import { messageOf } from "@/features/auth/refusal-text";
import { PRIVACY_URL, TERMS_URL } from "@/lib/site-links";

/** The page's title: "Before you continue" the first time; what changed when a version moved on. */
export function legalConsentTitle(status: LegalConsentStatus): string {
  if (status.acceptedPrivacyVersion === null) return "Before you continue";
  const privacy = status.acceptedPrivacyVersion !== status.privacyVersion;
  const terms = status.acceptedTermsVersion !== status.termsVersion;
  if (privacy && terms) return "We’ve updated our privacy notice and terms";
  return privacy ? "We’ve updated our privacy notice" : "We’ve updated our terms";
}

/** The two texts, each opening in the browser, with the version the person accepts. */
function LegalLinks({ status }: { readonly status: LegalConsentStatus }) {
  return (
    <Stack gap={2}>
      <Link href={PRIVACY_URL} external variant="standalone">
        {`Privacy notice (version ${status.privacyVersion})`}
      </Link>
      <Link href={TERMS_URL} external variant="standalone">
        {`Terms (version ${status.termsVersion})`}
      </Link>
    </Stack>
  );
}

/**
 * The consent form (D-231, AUTH-01/-02): the privacy notice and the terms to read, the tick that
 * accepts both, and the one gold action, held until the tick. Accepting sends the versions shown, so a
 * version that moved on meanwhile is refused (the API's own words show) and the card reloads with it.
 *
 *   <LegalConsentCard status={consent.data} />
 */
export function LegalConsentCard({ status }: { readonly status: LegalConsentStatus }) {
  const [hasAgreed, setHasAgreed] = useState(false);
  const accept = useAcceptLegalConsent();
  const versions = { privacyVersion: status.privacyVersion, termsVersion: status.termsVersion };
  return (
    <Stack gap={4}>
      <LegalLinks status={status} />
      <Checkbox
        label="I have read and accept the privacy notice and the terms"
        checked={hasAgreed}
        onCheckedChange={setHasAgreed}
      />
      <Button
        fullWidth
        size="lg"
        loading={accept.isPending}
        disabled={!hasAgreed}
        onPress={() => accept.mutate(versions)}
      >
        Accept and continue
      </Button>
      <InlineAlert text={accept.error ? messageOf(accept.error) : undefined} />
    </Stack>
  );
}
