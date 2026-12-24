import { isFeatureOn, useMe, useServiceAgreements } from "@ampm/api-client";
import { WEDDINGS_FEATURE } from "@ampm/core";

export interface Appointment {
  readonly isPending: boolean;
  /** They said yes to AMPM planning all of it, and their wedding isn't here yet. */
  readonly isAppointed: boolean;
}

/**
 * Whether AMPM is getting this client's wedding ready: between their yes to full management and the wedding itself,
 * nothing should offer them what they have said yes to. Always no while weddings are switched off.
 *
 *   const { isAppointed } = useAppointment();
 */
export function useAppointment(): Appointment {
  const isOn = isFeatureOn(useMe().data, WEDDINGS_FEATURE);
  const accepted = useServiceAgreements({ status: "accepted" }, { enabled: isOn });
  const items = accepted.data?.items ?? [];
  return {
    isPending: isOn && accepted.isPending,
    isAppointed:
      isOn &&
      items.some(
        ({ status, category, projectId }) =>
          status === "accepted" && category === "full_management" && projectId === null,
      ),
  };
}
