"use client";

import { useRouter } from "next/navigation";
import type { RsvpHousehold } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { ButtonLink } from "@/components/site/button-link";
import { FormButton } from "@/components/form/form-button";

import { peopleOf } from "./coming";
import { ComingCards } from "./coming-cards";
import { ComingTable } from "./coming-table";
import { HouseholdGate } from "./household-gate";
import { useRsvpCopy } from "./rsvp-copy";
import { dayAndTime } from "./rsvp-format";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES, RSVP_STEPS } from "./rsvp-routes";
import { RsvpShell } from "./rsvp-shell";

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

/** Back beside the action at a desk, where the arrow over the page is not drawn. */
export function StepButtons({
  backTo,
  next,
  onNext,
}: {
  readonly backTo: string;
  readonly next: string;
  readonly onNext: () => void;
}) {
  const { steps } = useRsvpCopy();
  return (
    <div className="flex items-center justify-between gap-4">
      <ButtonLink href={backTo} variant="secondary" className="hidden lg:inline-flex">
        {steps.back}
      </ButtonLink>
      <div className="flex w-full flex-col lg:w-64">
        <FormButton onClick={onNext}>{next}</FormButton>
      </div>
    </div>
  );
}

function Coming({ household }: { readonly household: RsvpHousehold }) {
  const { coming: copy } = useRsvpCopy();
  const router = useRouter();
  const { draft, answer } = useRsvpSite();
  const { functions, wedding, name } = household;
  const people = peopleOf(household, draft.coming);
  return (
    <RsvpShell
      step={RSVP_STEPS.coming}
      backTo={RSVP_ROUTES.household}
      headingId="rsvp-coming"
      title={copy.title}
      household={name}
      wedding={wedding}
      foot={
        <StepButtons
          backTo={RSVP_ROUTES.household}
          next={copy.next}
          onNext={() => router.push(RSVP_ROUTES.meals)}
        />
      }
    >
      <div className="flex flex-col gap-3 lg:hidden">
        <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>{copy.lead}</p>
        <WhenLine functions={functions} />
        <ComingCards people={people} onAnswer={answer} />
      </div>
      <div className={cn("hidden flex-col gap-4 lg:flex")}>
        <p className={textStyles({ tone: "muted" })}>{copy.leadTable}</p>
        <ComingTable {...{ people, functions }} onAnswer={answer} />
      </div>
    </RsvpShell>
  );
}

/** GR-03, who comes to what (Rsvp-3-Coming, Rsvp-Laptop). */
export function RsvpComingPage() {
  return <HouseholdGate>{(household) => <Coming household={household} />}</HouseholdGate>;
}
