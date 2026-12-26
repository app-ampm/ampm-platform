import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { legalConsentStatus, type LegalConsentRequest, type LegalConsentStatus } from "@ampm/core";

import { KEPT_PATIENCE_MS } from "../patience";
import { useApiClient } from "../provider";

export const LEGAL_CONSENT_QUERY_KEY = ["me", "legal-consent"] as const;

/**
 * Where the signed-in person stands on the privacy notice and the terms (D-231): the versions in force,
 * the ones they last accepted, and whether they must accept now. Pass `{ enabled: false }` while nobody
 * is signed in. The whole app waits for it, so a phone that works without a signal doesn't wait long on a bad one.
 *
 *   const consent = useLegalConsent({ enabled: hasSession });
 *   if (consent.data?.required) return <LegalConsentScreen status={consent.data} />;
 */
export function useLegalConsent({ enabled = true }: { readonly enabled?: boolean } = {}) {
  const api = useApiClient();
  return useQuery({
    queryKey: LEGAL_CONSENT_QUERY_KEY,
    queryFn: ({ signal }) =>
      api.request("/me/legal-consent", {
        schema: legalConsentStatus,
        signal,
        ...(api.held && { patienceMs: KEPT_PATIENCE_MS }),
      }),
    enabled,
    ...(api.held && { retry: false }),
  });
}

/**
 * Accepts the versions the screen showed; the answer replaces the cached status, so a gate waiting on
 * it opens at once. A 409 means the versions moved on while the screen was open.
 *
 *   useAcceptLegalConsent().mutate({ privacyVersion, termsVersion });
 */
export function useAcceptLegalConsent() {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation<LegalConsentStatus, Error, LegalConsentRequest>({
    mutationFn: (body) =>
      api.request("/me/legal-consent", { method: "POST", body, schema: legalConsentStatus }),
    onSuccess: (status) => queryClient.setQueryData(LEGAL_CONSENT_QUERY_KEY, status),
    onError: () => queryClient.invalidateQueries({ queryKey: LEGAL_CONSENT_QUERY_KEY }),
  });
}
