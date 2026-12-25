import { HOUSEHOLD_GUESTS_MAX } from "@ampm/core";
import { Button, Row, Stack } from "@ampm/ui";

import { Panel } from "@/components/panel";

import {
  GuestAgeFields,
  GuestContactFields,
  GuestFoodField,
  GuestNameFields,
  type GuestFieldsProps,
} from "./guest-fields";
import type { Faults, GuestDraft } from "./guest-form";
import { withoutPerson, withPerson, withPersonChanged } from "./household-form";
import type { HouseholdForm } from "./use-household-form";

export interface HouseholdPeopleFieldsProps {
  readonly form: HouseholdForm;
}

/** The faults of one person of the form: "guests.1.phone" is the phone of the second. */
function errorsOf(errors: Faults, index: number): Faults {
  const place = `guests.${index}.`;
  const theirs = Object.entries(errors).filter(([at]) => at.startsWith(place));
  return Object.fromEntries(theirs.map(([at, words]) => [at.slice(place.length), words]));
}

/** What the fields of one person need of the form. */
function fieldsOf({ draft, patch, errors, fieldRef }: HouseholdForm, person: GuestDraft) {
  const index = draft.people.indexOf(person);
  return {
    draft: person,
    patch: (next) => patch(withPersonChanged(draft, person.key, next)),
    errors: errorsOf(errors, index),
    fieldRef: (field) => fieldRef(`guests.${index}.${field}`),
    testID: `person-${index}`,
  } satisfies GuestFieldsProps;
}

/** Whom AMPM writes to for the household: the first person of it. */
function MainContact({ form }: HouseholdPeopleFieldsProps) {
  const [main] = form.draft.people;
  if (!main) return null;
  const fields = fieldsOf(form, main);
  return (
    <Panel title="Main contact" testID="household-form-main">
      <Stack gap={4}>
        <GuestNameFields {...fields} />
        <GuestContactFields {...fields} />
        <GuestFoodField {...fields} />
      </Stack>
    </Panel>
  );
}

interface CompanionProps extends HouseholdPeopleFieldsProps {
  readonly person: GuestDraft;
}

/** Somebody who comes with them: a name, how old and what they eat. The rest is written on the household’s page. */
function Companion({ form, person }: CompanionProps) {
  const fields = fieldsOf(form, person);
  const { draft, patch } = form;
  return (
    <Stack gap={3} className="border-t border-subtle pt-4" testID={fields.testID}>
      <GuestNameFields {...fields} />
      <GuestAgeFields {...fields} />
      <GuestFoodField {...fields} />
      <Row>
        <Button
          variant="ghost"
          size="sm"
          icon="x"
          onPress={() => patch(withoutPerson(draft, person.key))}
          accessibilityLabel={`Leave out ${person.firstName.trim() || "this person"}`}
          testID={`${fields.testID}-remove`}
        >
          Leave them out
        </Button>
      </Row>
    </Stack>
  );
}

/**
 * The people of a new household (TW-51): its main contact, then whoever comes with them, one by one.
 *
 *   <HouseholdPeopleFields form={form} />
 */
export function HouseholdPeopleFields({ form }: HouseholdPeopleFieldsProps) {
  const { draft, patch } = form;
  const [, ...others] = draft.people;
  return (
    <>
      <MainContact form={form} />
      <Panel title="Who comes with them" testID="household-form-others">
        <Stack gap={4}>
          {others.map((person) => (
            <Companion key={person.key} form={form} person={person} />
          ))}
          {draft.people.length < HOUSEHOLD_GUESTS_MAX ? (
            <Row>
              <Button
                variant="secondary"
                size="sm"
                icon="plus"
                onPress={() => patch(withPerson(draft))}
                testID="household-add-person"
              >
                {others.length === 0 ? "Add a person" : "Add another person"}
              </Button>
            </Row>
          ) : null}
        </Stack>
      </Panel>
    </>
  );
}
