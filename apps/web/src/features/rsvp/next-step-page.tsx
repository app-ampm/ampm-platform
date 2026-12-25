"use client";

import type { RsvpHousehold } from "@ampm/core";
import { textStyles } from "@ampm/ui/styles";

import { ContactCard } from "./contact-card";
import { HouseholdGate } from "./household-gate";
import { useRsvpCopy } from "./rsvp-copy";
import { RSVP_ROUTES, RSVP_STEPS } from "./rsvp-routes";
import { RsvpShell } from "./rsvp-shell";

function NextStep({ household }: { readonly household: RsvpHousehold }) {
  const { meals } = useRsvpCopy();
  return (
    <RsvpShell
      step={RSVP_STEPS.meals}
      backTo={RSVP_ROUTES.coming}
      headingId="rsvp-meals"
      title={meals.title}
      household={household.name}
      wedding={household.wedding}
      foot={<ContactCard contact={household.contact} />}
    >
      <p className={textStyles({ tone: "body" })}>{meals.body}</p>
    </RsvpShell>
  );
}

/** Stands where the meals come in (GR-04, slice 2d), while the guest list is switched off everywhere. */
export function RsvpNextStepPage() {
  return <HouseholdGate>{(household) => <NextStep household={household} />}</HouseholdGate>;
}
