import { useHouseholdOptions } from "@ampm/api-client";
import type { HouseholdOptions } from "@ampm/core";
import { Columns, Input, Select, Stack, Text, Toggle } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { FunctionPicks } from "./function-picks";
import { LANGUAGE_WORDS, optionsOf, SIDE_OPTIONS } from "./guests.format";
import { ALLOWANCES, nameFromPeople, NONE } from "./household-form";
import { HouseholdPeopleFields } from "./household-people-fields";
import { useGuestPermissions } from "./use-guest-permissions";
import { HOUSEHOLD_LABELS, type HouseholdForm } from "./use-household-form";

interface CardProps {
  readonly form: HouseholdForm;
  readonly options: HouseholdOptions | undefined;
}

const NO_OPTIONS: HouseholdOptions = { tiers: [], invitedBy: [], functions: [] };

/** What they are called, and whose guests they are. */
function WhoTheyAre({ form }: Pick<CardProps, "form">) {
  const { draft, patch, errors, fieldRef } = form;
  const suggested = nameFromPeople(draft);
  return (
    <Panel title="The household" testID="household-form-who">
      <Stack gap={4}>
        <Input
          label={HOUSEHOLD_LABELS.name}
          value={draft.name}
          onChangeText={(name) => patch({ name })}
          placeholder={suggested || "e.g. The Kapoor family"}
          helpText={
            draft.people.length > 0 ? "Left empty, it is the main contact’s last name." : undefined
          }
          errorText={errors["name"]}
          autoCapitalize="words"
          ref={fieldRef("name")}
          testID="household-name"
        />
        <Select
          label={HOUSEHOLD_LABELS.side}
          value={draft.side}
          options={SIDE_OPTIONS}
          onChange={(side) => patch({ side })}
          placeholder="Choose a side"
          errorText={errors["side"]}
          required
          testID="household-side"
        />
      </Stack>
    </Panel>
  );
}

/** Which of AMPM's groups they are in, as it was named when it was chosen; and which of the family asked them. */
function GroupAndHost({ form, options = NO_OPTIONS }: CardProps) {
  const { draft, patch, errors } = form;
  const tiers = [...new Set([...options.tiers, ...(draft.tier === NONE ? [] : [draft.tier])])];
  return (
    <>
      <Select
        label={HOUSEHOLD_LABELS.tier}
        value={draft.tier}
        options={[
          { value: NONE, label: "No group" },
          ...tiers.map((name) => ({ value: name, label: name })),
        ]}
        onChange={(tier) => patch({ tier })}
        errorText={errors["tier"]}
        testID="household-tier"
      />
      <Select
        label={HOUSEHOLD_LABELS.invitedByContactId}
        value={draft.invitedByContactId}
        options={[
          { value: NONE, label: "Nobody in particular" },
          ...options.invitedBy.map(({ id, name }) => ({ value: id, label: name })),
        ]}
        onChange={(invitedByContactId) => patch({ invitedByContactId })}
        errorText={errors["invitedByContactId"]}
        testID="household-invited-by"
      />
    </>
  );
}

function HowTheyAreAsked({ form, options }: CardProps) {
  const { draft, patch } = form;
  return (
    <Panel title="How they are asked" testID="household-form-asked">
      <Stack gap={4}>
        <Select
          label={HOUSEHOLD_LABELS.language}
          value={draft.language}
          options={optionsOf(LANGUAGE_WORDS)}
          onChange={(language) => patch({ language })}
          testID="household-language"
        />
        <GroupAndHost form={form} options={options} />
        <Select
          label={HOUSEHOLD_LABELS.maxAdditionalGuests}
          value={draft.allowance}
          options={ALLOWANCES}
          onChange={(allowance) => patch({ allowance })}
          helpText="People they can bring without asking AMPM, when they answer."
          testID="household-allowance"
        />
        <Toggle
          label={HOUSEHOLD_LABELS.takesWhatsapp}
          description="Only when somebody of the household said yes."
          value={draft.takesWhatsapp}
          onValueChange={(takesWhatsapp) => patch({ takesWhatsapp })}
          testID="household-whatsapp"
        />
      </Stack>
    </Panel>
  );
}

/** What everyone of a new household is asked to; one person’s can be changed on the household’s page. */
function AskThemTo({ form, options = NO_OPTIONS }: CardProps) {
  const { replies } = useGuestPermissions();
  if (!replies.canWrite || options.functions.length === 0) return null;
  const { draft, patch } = form;
  return (
    <Panel title="Ask them all to" testID="household-form-functions">
      <FunctionPicks
        functions={options.functions}
        picked={draft.functionIds}
        onChange={(functionIds) => patch({ functionIds })}
        testID="household-ask"
      />
      <Text tone="muted" className="text-md">
        Nothing is sent to them yet. Each person can be changed later.
      </Text>
    </Panel>
  );
}

export interface HouseholdFormFieldsProps {
  readonly projectId: string;
  readonly form: HouseholdForm;
  readonly isNew: boolean;
}

/**
 * The form's cards: the household and, for a new one, its people and what they are asked to, with how AMPM asks them
 * beside it on a computer.
 */
export function HouseholdFormFields({ projectId, form, isNew }: HouseholdFormFieldsProps) {
  const options = useHouseholdOptions(projectId).data;
  return (
    <Columns ratios={[2, 1]} gap={4.5} align="start">
      <Stack key="who" gap={4.5}>
        <WhoTheyAre form={form} />
        {isNew ? <HouseholdPeopleFields form={form} /> : null}
        {isNew ? <AskThemTo form={form} options={options} /> : null}
      </Stack>
      <HowTheyAreAsked key="asked" form={form} options={options} />
    </Columns>
  );
}
