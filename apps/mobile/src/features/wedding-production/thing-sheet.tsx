import { Button, Input, Select, Sheet, Stack } from "@ampm/ui";

import { MomentFields } from "@/features/wedding-day/moment-fields";

import { KIND_OPTIONS } from "./production.format";
import { THING_LABELS as LABELS } from "./thing-form";
import { useThingForm, type ThingForm, type ThingSheetProps } from "./use-thing-form";

const NAME_MAX = 160;
const TEXT_MAX = 2000;
const SEARCH_FROM = 8;

function WhatFields({ form }: { readonly form: ThingForm }) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <>
      <Select
        label="Kind"
        value={draft.category}
        options={KIND_OPTIONS}
        onChange={(category) => patch({ category })}
        testID="thing-kind"
      />
      <Input
        label={LABELS.description}
        required
        placeholder="e.g. Cordless microphones"
        value={draft.description}
        onChangeText={(description) => patch({ description })}
        errorText={errors.description}
        maxLength={NAME_MAX}
        ref={fieldRef("description")}
        testID="thing-description"
      />
      <Input
        label={LABELS.quantity}
        required
        keyboardType="number-pad"
        value={draft.quantity}
        onChangeText={(quantity) => patch({ quantity })}
        errorText={errors.quantity}
        ref={fieldRef("quantity")}
        testID="thing-quantity"
      />
    </>
  );
}

function PeopleFields({ form }: { readonly form: ThingForm }) {
  const { draft, patch, owners, vendors, checks } = form;
  return (
    <>
      <Select
        label="Who sees to it"
        value={draft.owner}
        options={owners}
        onChange={(owner) => patch({ owner })}
        searchable={owners.length > SEARCH_FROM}
        searchLabel="Find a person"
        testID="thing-owner"
      />
      <Select
        label="Which vendor brings it"
        value={draft.vendor}
        options={vendors}
        onChange={(vendor) => patch({ vendor })}
        searchable={vendors.length > SEARCH_FROM}
        searchLabel="Find a vendor"
        testID="thing-vendor"
      />
      {checks.length > 1 ? (
        <Select
          label="The check it stands behind"
          helpText="Once it is tested, that check is ticked by itself."
          value={draft.check}
          options={checks}
          onChange={(check) => patch({ check })}
          testID="thing-check"
        />
      ) : null}
    </>
  );
}

/**
 * One thing a function's stage needs: what, how many, who sees to it, who brings it and by when it works (TW-64, D-405).
 *
 *   <ThingSheet projectId={projectId} people={people} vendors={vendors} target={target} onClose={close} />
 */
export function ThingSheet(props: ThingSheetProps) {
  const form = useThingForm(props);
  const { item, functionName, draft, patch, errors, fieldRef, isPending, submit } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={item ? "Change what is needed" : `Needed at the ${functionName}`}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="thing-save">
          {item ? "Save" : "Add it"}
        </Button>
      }
      testID="thing-sheet"
    >
      <Stack gap={4}>
        <WhatFields form={form} />
        <MomentFields
          label={LABELS.day}
          moment={draft}
          onChange={patch}
          errors={errors}
          fieldRef={fieldRef}
          testID="thing"
        />
        <PeopleFields form={form} />
        <Input
          label="Notes"
          multiline
          value={draft.notes}
          onChangeText={(notes) => patch({ notes })}
          maxLength={TEXT_MAX}
          testID="thing-notes"
        />
      </Stack>
    </Sheet>
  );
}
