import { Button, Grid, Input, Select, Sheet, Stack, Text, TimeInput } from "@ampm/ui";

import { HolderFields } from "@/features/wedding-day/holder-fields";

import { CUE_LABELS as LABELS, dayNote } from "./cue-form";
import { useCueForm, type CueForm, type CueSheetProps } from "./use-cue-form";

const TITLE_MAX = 255;
const NOTES_MAX = 2000;
const SEARCH_FROM = 8;
const TWO = { base: 2, md: 2, lg: 2 } as const;

function TimeFields({ form }: { readonly form: CueForm }) {
  const { draft, patch, errors, fieldRef, function: fn } = form;
  const note = fn && dayNote(fn, draft.from);
  return (
    <Stack gap={2}>
      <Grid columns={TWO} gap={3}>
        <TimeInput
          label={LABELS.from}
          required
          value={draft.from}
          onChange={(from) => patch({ from })}
          errorText={errors.from}
          ref={fieldRef("from")}
          testID="cue-from"
        />
        <TimeInput
          label={LABELS.until}
          value={draft.until}
          onChange={(until) => patch({ until })}
          errorText={errors.until}
          ref={fieldRef("until")}
          testID="cue-until"
        />
      </Grid>
      {note ? <Text tone="muted">{note}</Text> : null}
    </Stack>
  );
}

function WhoseFields({ form }: { readonly form: CueForm }) {
  const { draft, patch, errors, fieldRef, callers, vendors } = form;
  const hasVendors = vendors.length > 1;
  return (
    <>
      <HolderFields
        label="Who calls it"
        nameLabel={LABELS.ownerName}
        draft={draft}
        onChange={patch}
        options={callers}
        errorText={errors.ownerName}
        nameRef={fieldRef("ownerName")}
        testID="cue-caller"
      />
      {hasVendors ? (
        <Select
          label="Which vendor it is for"
          value={draft.vendor}
          options={vendors}
          onChange={(vendor) => patch({ vendor })}
          searchable={vendors.length > SEARCH_FROM}
          searchLabel="Find a vendor"
          testID="cue-vendor"
        />
      ) : null}
    </>
  );
}

/**
 * One moment of a function's run of show: what happens, when, and who calls it (TW-73, D-408).
 *
 *   <CueSheet projectId={projectId} people={people} vendors={vendors} isVendorsOnly={false} target={target} onClose={close} />
 */
export function CueSheet(props: CueSheetProps) {
  const form = useCueForm(props);
  const { cue, function: fn, draft, patch, errors, fieldRef, isPending, submit } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={cue ? "Change the moment" : `A moment of the ${fn?.name ?? "function"}`}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="cue-save">
          {cue ? "Save" : "Add it"}
        </Button>
      }
      testID="cue-sheet"
    >
      <Stack gap={4}>
        <Input
          label={LABELS.title}
          required
          placeholder="e.g. The couple arrive by boat"
          value={draft.title}
          onChangeText={(title) => patch({ title })}
          errorText={errors.title}
          maxLength={TITLE_MAX}
          ref={fieldRef("title")}
          testID="cue-title"
        />
        <TimeFields form={form} />
        <WhoseFields form={form} />
        <Input
          label="Notes for the crew"
          multiline
          placeholder="e.g. Follow spot on, at the DJ’s signal"
          value={draft.notes}
          onChangeText={(notes) => patch({ notes })}
          maxLength={NOTES_MAX}
          testID="cue-notes"
        />
      </Stack>
    </Sheet>
  );
}
