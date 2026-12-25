import { useEffect } from "react";
import { useRsvpHousehold } from "@ampm/api-client";
import type { RsvpHousehold } from "@ampm/core";

import type { RsvpNotice } from "./flow";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES } from "./rsvp-routes";
import { useRefused } from "./use-refused";
import { useSendTo } from "./use-send-to";

export type HouseholdView =
  | { readonly kind: "loading" }
  | { readonly kind: "failed"; readonly notice: RsvpNotice; readonly retry: () => void }
  | {
      readonly kind: "ready";
      readonly household: RsvpHousehold;
      readonly sessionToken: string;
    };

/**
 * The household whose reply this is, for every page after "Yes, that's us". Without that yes it leads back to it, and
 * without a household to the invitation.
 *
 *   const view = useHousehold();
 */
export function useHousehold(): HouseholdView {
  const { session } = useRsvpSite().flow.state;
  const isTheirs = session?.isConfirmed === true;
  useSendTo(isTheirs ? null : session === null ? RSVP_ROUTES.welcome : RSVP_ROUTES.household);
  const { data, error, refetch } = useRsvpHousehold(isTheirs ? session.token : null);
  const { refused, onError } = useRefused();
  useEffect(() => {
    if (error) onError(error);
  }, [error, onError]);
  if (!isTheirs) return { kind: "loading" };
  if (data) return { kind: "ready", household: data, sessionToken: session.token };
  if (error && refused.notice)
    return { kind: "failed", notice: refused.notice, retry: () => void refetch() };
  return { kind: "loading" };
}
