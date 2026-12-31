import type { ReactNode } from "react";
import { useLegalConsent } from "@ampm/api-client";
import { Button, SignInLayout } from "@ampm/ui";

import { StartLoading } from "@/components/start-loading";
import { useIsSignedIn } from "@/lib/session";
import { MainPart } from "@/navigation/main-part";
import { useSignOut } from "@/navigation/sign-out";

import { LegalConsentCard, legalConsentTitle } from "./legal-consent-card";

/**
 * Asks for consent to the privacy notice and the terms before anything else (D-231): once someone is
 * signed in (right after activation, at a client's first sign-in, and whenever the Super Admin moves a
 * version in `legal.versions`), the card takes the place of every screen until they accept, with Sign
 * out as the way back. No screen shows while the answer is on its way, so none flashes first; a wait
 * longer than a moment says that the app is opening. If the
 * status cannot be read (offline, an expired session) the screens go on, and their own states say why;
 * the person is asked at the next read.
 *
 *   <LegalConsentGate><AppStack /></LegalConsentGate>
 */
export function LegalConsentGate({ children }: { readonly children: ReactNode }) {
  const hasSession = useIsSignedIn();
  const consent = useLegalConsent({ enabled: hasSession });
  const signOut = useSignOut();
  if (!hasSession || consent.isError) return children;
  if (consent.isPending) return <StartLoading />;
  if (!consent.data.required) return children;
  return (
    <MainPart>
      <SignInLayout
        testID="legal-consent"
        audience="client"
        title={legalConsentTitle(consent.data)}
        subtitle="Please read AMPM’s privacy notice and terms. You need to accept them to use AMPM."
        aside={
          <Button variant="ghost" className="self-center" onPress={signOut}>
            Sign out
          </Button>
        }
      >
        <LegalConsentCard status={consent.data} />
      </SignInLayout>
    </MainPart>
  );
}
