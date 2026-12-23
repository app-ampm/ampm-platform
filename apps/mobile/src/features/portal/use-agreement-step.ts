import { isFeatureOn, useMe, useServiceAgreements } from "@ampm/api-client";
import { WEDDINGS_FEATURE } from "@ampm/core";

import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";

import { agreementStep, type WaitingStep } from "./waiting-steps.format";

/**
 * The agreement AMPM waits for this client to accept, for the home's gold card (D-344). Nothing while weddings are
 * switched off, and nothing about a wedding on hold, whose agreements can't be accepted.
 *
 *   const agreement = useAgreementStep();
 */
export function useAgreementStep({
  enabled = true,
}: { readonly enabled?: boolean } = {}): WaitingStep | null {
  const isOn = isFeatureOn(useMe().data, WEDDINGS_FEATURE);
  const sent = useServiceAgreements({ status: "sent" }, { enabled: isOn && enabled });
  const stopOf = useWeddingStops();
  if (!isOn || !enabled) return null;
  return agreementStep(
    (sent.data?.items ?? []).filter(({ projectId }) => !projectId || stopOf(projectId) === null),
  );
}
