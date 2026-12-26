import { Button, DateInput, Grid, Input, Select, Sheet, Stack, TimeInput } from "@ampm/ui";

import { ACT_LABELS as LABELS } from "./act-form";
import { useActForm, type ActForm, type ActSheetProps } from "./use-act-form";

const NAME_MAX = 160;
const TEXT_MAX = 2000;
const SEARCH_FROM = 8;
const TWO = { base: 2, md: 2, lg: 2 } as const;

function WhoFields({ form }: { readonly form: ActForm }) {
  const { draft, patch, vendors } = form;
  return (
    <>
      <Input
        label="Who performs"
        placeholder="Leave empty while nobody is found"
        value={draft.artistName}
        onChangeText={(artistName) => patch({ artistName })}
        maxLength={NAME_MAX}
        testID="act-artist"
      />
      <Select
        label="Which vendor brings them"
        value={draft.vendor}
        options={vendors}
        onChange={(vendor) => patch({ vendor })}
        searchable={vendors.length > SEARCH_FROM}
        searchLabel="Find a vendor"
        testID="act-vendor"
      />
    </>
  );
}

function SlotFields({ form }: { readonly form: ActForm }) {
  const { draft, patch, errors, fieldRef } = form;
  return (
    <>
      <DateInput
        label={LABELS.day}
        value={draft.day}
        onChange={(day) => patch({ day })}
        errorText={errors.day}
        ref={fieldRef("day")}
        testID="act-day"
      />
      <Grid columns={TWO} gap={3}>
        <TimeInput
          label={LABELS.from}
          value={draft.from}
          onChange={(from) => patch({ from })}
          errorText={errors.from}
          ref={fieldRef("from")}
          testID="act-from"
        />
        <TimeInput
          label={LABELS.until}
          value={draft.until}
          onChange={(until) => patch({ until })}
          errorText={errors.until}
          ref={fieldRef("until")}
          testID="act-until"
        />
      </Grid>
    </>
  );
}

function NeedFields({ form: { draft, patch } }: { readonly form: ActForm }) {
  return (
    <>
      <Input
        label="Where they wait, and what they eat"
        multiline
        placeholder="e.g. Room 104 from 17:00, tea and dinner for six"
        value={draft.hospitality}
        onChangeText={(hospitality) => patch({ hospitality })}
        maxLength={TEXT_MAX}
        testID="act-hospitality"
      />
      <Input
        label="How they travel"
        multiline
        placeholder="e.g. Fly in on Friday, one van from the airport"
        value={draft.travel}
        onChangeText={(travel) => patch({ travel })}
        maxLength={TEXT_MAX}
        testID="act-travel"
      />
    </>
  );
}

/**
 * One act of a function: what is performed, who performs it, when, and what they need (TW-64, D-405).
 *
 *   <ActSheet projectId={projectId} vendors={vendors} target={target} onClose={close} />
 */
export function ActSheet(props: ActSheetProps) {
  const form = useActForm(props);
  const { act, functionName, draft, patch, errors, fieldRef, isPending, submit } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={act ? "Change the act" : `An act at the ${functionName}`}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="act-save">
          {act ? "Save" : "Add it"}
        </Button>
      }
      testID="act-sheet"
    >
      <Stack gap={4}>
        <Input
          label={LABELS.performance}
          required
          placeholder="e.g. Shehnai, live"
          value={draft.performance}
          onChangeText={(performance) => patch({ performance })}
          errorText={errors.performance}
          maxLength={NAME_MAX}
          ref={fieldRef("performance")}
          testID="act-performance"
        />
        <WhoFields form={form} />
        <SlotFields form={form} />
        <NeedFields form={form} />
      </Stack>
    </Sheet>
  );
}
