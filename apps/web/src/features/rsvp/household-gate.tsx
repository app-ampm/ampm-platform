import type { ReactNode } from "react";
import type { RsvpHousehold } from "@ampm/core";
import { textStyles } from "@ampm/ui/styles";

import { StepHeading } from "@/components/form/step-heading";

import { ContactCard } from "./contact-card";
import { PictureSheet } from "./picture-sheet";
import { useRsvpCopy } from "./rsvp-copy";
import { RsvpGate, RsvpLoading, Unreachable } from "./rsvp-gate";
import { useHousehold } from "./use-household";

/** A reply is sent once, and from then on the RSVP team changes it (AC-10.13). */
function Sent({ household }: { readonly household: RsvpHousehold }) {
  const { sent } = useRsvpCopy();
  return (
    <PictureSheet city={household.wedding.city} headingId="rsvp-sent" align="start">
      <StepHeading id="rsvp-sent" title={sent.title} />
      <p className={textStyles({ tone: "body" })}>{sent.body}</p>
      <ContactCard contact={household.contact} />
    </PictureSheet>
  );
}

interface HouseholdGateProps {
  readonly children: (household: RsvpHousehold) => ReactNode;
}

function Read({ children }: HouseholdGateProps) {
  const view = useHousehold();
  if (view.kind === "failed") return <Unreachable notice={view.notice} onRetry={view.retry} />;
  if (view.kind === "loading") return <RsvpLoading />;
  return view.household.sentAt === null ? (
    children(view.household)
  ) : (
    <Sent household={view.household} />
  );
}

/**
 * What every page after "Yes, that's us" starts with: the household, while its reply is still to send.
 *
 *   <HouseholdGate>{(household) => <Coming household={household} />}</HouseholdGate>
 */
export function HouseholdGate({ children }: HouseholdGateProps) {
  return <RsvpGate>{() => <Read>{children}</Read>}</RsvpGate>;
}
