"use client";

import { useRouter } from "next/navigation";
import type { RsvpHousehold } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { FormButton } from "@/components/form/form-button";

import { BringSomebody, useBringing } from "./bring-somebody";
import { ComingCards } from "./coming-cards";
import { ComingTable } from "./coming-table";
import { HouseholdGate, type HouseholdPageProps } from "./household-gate";
import { comersOf, peopleOf } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import { dayAndTime } from "./rsvp-format";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES } from "./rsvp-routes";
import { RsvpShell } from "./rsvp-shell";
import { StepButtons } from "./step-buttons";

/** When each function is, which a phone's tiles have no room for. */
function WhenLine({ functions }: Pick<RsvpHousehold, "functions">) {
  const copy = useRsvpCopy();
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4">
      {functions.map((fn) => (
        <li key={fn.id} className={textStyles({ variant: "bodySmall", tone: "body" })}>
          <span className={cn(textStyles({ variant: "label" }), "block break-words")}>
            {fn.name}
          </span>{" "}
          {dayAndTime(fn, copy)}
        </li>
      ))}
    </ul>
  );
}

/** How to answer: a tile on a phone, a pill in the table at a desk. */
function Lead() {
  const { coming } = useRsvpCopy();
  return (
    <>
      <span className="lg:hidden">{coming.lead}</span>
      <span className="hidden lg:inline">{coming.leadTable}</span>
    </>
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
      step="coming"
      headingId="rsvp-coming"
      title={copy.title}
      lead={<Lead />}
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
      <div className="flex flex-col gap-5 lg:hidden">
        <WhenLine functions={household.functions} />
        <ComingCards {...presses} />
      </div>
      <div className="hidden lg:block">
        <ComingTable functions={household.functions} {...presses} />
      </div>
      <BringSomebody {...bringing} />
    </RsvpShell>
  );
}

/** GR-03, who comes to what (ARsvp2, AmRsvp2). */
export function RsvpComingPage() {
  return <HouseholdGate>{(props) => <Coming {...props} />}</HouseholdGate>;
}
