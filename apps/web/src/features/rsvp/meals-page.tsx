"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { FormButton } from "@/components/form/form-button";

import { HouseholdGate, type HouseholdPageProps } from "./household-gate";
import { foodField, MealCard } from "./meal-card";
import { comersOf, peopleOf, unfedOf } from "./people";
import { useRsvpCopy } from "./rsvp-copy";
import { withFood, withNeeds } from "./rsvp-draft";
import { useRsvpSite } from "./rsvp-provider";
import { RSVP_ROUTES, RSVP_STEPS } from "./rsvp-routes";
import { RsvpShell } from "./rsvp-shell";
import { FootNote, StepButtons } from "./step-buttons";
import { useSendTo } from "./use-send-to";

/** Who eats, what is missing after a try to go on, and going on. */
function useMeals(household: HouseholdPageProps["household"]) {
  const router = useRouter();
  const { draft, edit } = useRsvpSite();
  const [isTried, setTried] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const people = comersOf(peopleOf(household, draft));
  // Nobody comes, so nobody eats.
  useSendTo(people.length === 0 ? RSVP_ROUTES.check : null);
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    const [first] = unfedOf(people);
    if (first === undefined) return router.push(RSVP_ROUTES.check);
    setTried(true);
    return form.current
      ?.querySelector<HTMLInputElement>(`input[name="${foodField(first.id)}"]`)
      ?.focus();
  };
  return { people, edit, isTried, form: { ref: form, onSubmit } };
}

function MealsFoot() {
  const { meals } = useRsvpCopy();
  return (
    <FootNote words={meals.private}>
      <StepButtons backTo={RSVP_ROUTES.coming}>
        <FormButton type="submit">{meals.next}</FormButton>
      </StepButtons>
    </FootNote>
  );
}

function Meals({ household }: HouseholdPageProps) {
  const { meals } = useRsvpCopy();
  const { people, edit, isTried, form } = useMeals(household);
  return (
    <RsvpShell
      step={RSVP_STEPS.meals}
      backTo={RSVP_ROUTES.coming}
      headingId="rsvp-meals"
      title={meals.title}
      picture="thali"
      household={household.name}
      wedding={household.wedding}
      form={form}
      foot={<MealsFoot />}
    >
      <ul className="flex flex-col gap-2.5">
        {people.map((person) => (
          <MealCard
            key={person.id}
            person={person}
            isMissing={isTried && person.food === null}
            onFood={(food) => edit((from) => withFood(from, person.id, food))}
            onNeeds={(change) => edit((from) => withNeeds(from, person.id, change))}
          />
        ))}
      </ul>
    </RsvpShell>
  );
}

/** GR-04, what everybody eats and needs (Rsvp-4-Meals). */
export function RsvpMealsPage() {
  return <HouseholdGate>{(props) => <Meals {...props} />}</HouseholdGate>;
}
