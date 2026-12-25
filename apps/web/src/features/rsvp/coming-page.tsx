"use client";

import { useRouter } from "next/navigation";
import type { RsvpHousehold } from "@ampm/core";
import { textStyles } from "@ampm/ui/styles";

import { FormButton } from "@/components/form/form-button";

import { BringSomebody, useBringing } from "./bring-somebody";
import { ComingCards } from "./coming-cards";
import { ComingTable } from "./coming-table";
import { HouseholdGate, type HouseholdPageProps } from "./household-gate";
import { comersOf, peopleOf } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import { dayAndTime } from "./rsvp-format";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES, RSVP_STEPS } from "./rsvp-routes";
import { RsvpShell } from "./rsvp-shell";
import { StepButtons } from "./step-buttons";

/** When each function is, which a phone's arches have no room for. */
function WhenLine({ functions }: Pick<RsvpHousehold, "functions">) {
  const { locale } = useRsvpCopy();
  return (
    <ul className="flex flex-wrap gap-x-3.5 gap-y-0.5">
      {functions.map((fn) => (
        <li key={fn.id} className={textStyles({ variant: "bodySmall", tone: "muted" })}>
          <span className={textStyles({ variant: "label" })}>{fn.name}</span>{" "}
          {dayAndTime(fn, locale)}
        </li>
      ))}
    </ul>
  );
}

function Coming({ household }: HouseholdPageProps) {
  const { coming: copy } = useRsvpCopy();
  const router = useRouter();
  const { draft, answer } = useRsvpSite();
  const { takeOff, ...bringing } = useBringing(household);
  const people = peopleOf(household, draft);
  const isSomebodyComing = comersOf(people).length > 0;
  const next = isSomebodyComing ? RSVP_ROUTES.meals : RSVP_ROUTES.check;
  const presses = { people, onAnswer: answer, onRemove: takeOff };
  return (
    <RsvpShell
      step={RSVP_STEPS.coming}
      backTo={RSVP_ROUTES.household}
      headingId="rsvp-coming"
      title={copy.title}
      household={household.name}
      wedding={household.wedding}
      foot={
        <StepButtons backTo={RSVP_ROUTES.household}>
          <FormButton onClick={() => router.push(next)}>
            {isSomebodyComing ? copy.next : copy.nextCheck}
          </FormButton>
        </StepButtons>
      }
    >
      <div className="flex flex-col gap-3 lg:hidden">
        <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>{copy.lead}</p>
        <WhenLine functions={household.functions} />
        <ComingCards {...presses} />
      </div>
      <div className="hidden flex-col gap-4 lg:flex">
        <p className={textStyles({ tone: "muted" })}>{copy.leadTable}</p>
        <ComingTable functions={household.functions} {...presses} />
      </div>
      <BringSomebody {...bringing} />
    </RsvpShell>
  );
}

/** GR-03, who comes to what (Rsvp-3-Coming, Rsvp-Laptop). */
export function RsvpComingPage() {
  return <HouseholdGate>{(props) => <Coming {...props} />}</HouseholdGate>;
}
