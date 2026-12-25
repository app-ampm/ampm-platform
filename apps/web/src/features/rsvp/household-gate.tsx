import type { ReactNode } from "react";
import type { RsvpHousehold } from "@ampm/core";

import { RsvpGate, RsvpLoading, Unreachable } from "./rsvp-gate";
import { RSVP_ROUTES } from "./rsvp-routes";
import { useHousehold } from "./use-household";
import { useSendTo } from "./use-send-to";

/** What a page after "Yes, that's us" is given: the household, and the session its calls go with. */
export interface HouseholdPageProps {
  readonly household: RsvpHousehold;
  readonly sessionToken: string;
}

interface HouseholdGateProps {
  /** Which household the page is for: one whose reply is still to send, one whose reply is sent, or either. */
  readonly reply?: "open" | "sent" | "either" | undefined;
  readonly children: (props: HouseholdPageProps) => ReactNode;
}

function Read({ reply = "open", children }: HouseholdGateProps) {
  const view = useHousehold();
  const isSent = view.kind === "ready" && view.household.sentAt !== null;
  const isHere = view.kind === "ready" && (reply === "either" || (reply === "sent") === isSent);
  const elsewhere = isSent ? RSVP_ROUTES.done : RSVP_ROUTES.coming;
  useSendTo(view.kind === "ready" && !isHere ? elsewhere : null);
  if (view.kind === "failed") return <Unreachable notice={view.notice} onRetry={view.retry} />;
  if (view.kind === "loading" || !isHere) return <RsvpLoading />;
  return children(view);
}

/**
 * What every page after "Yes, that's us" starts with: the household. A reply is sent once (AC-10.13), so from then on
 * the pages that make one lead to what was sent, and before it that page leads to them.
 *
 *   <HouseholdGate>{(props) => <Coming {...props} />}</HouseholdGate>
 */
export function HouseholdGate(props: HouseholdGateProps) {
  return <RsvpGate>{() => <Read {...props} />}</RsvpGate>;
}
