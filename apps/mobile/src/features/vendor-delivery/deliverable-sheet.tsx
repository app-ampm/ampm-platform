import { Button, DateInput, Grid, Input, Select, Sheet, Stack, TimeInput } from "@ampm/ui";

import { DELIVERABLE_LABELS as LABELS } from "./deliverable-form";
import {
  useDeliverableForm,
  type DeliverableForm,
  type DeliverableSheetProps,
} from "./use-deliverable-form";

const TITLE_MAX = 255;
const NOTES_MAX = 10_000;
const TWO = { base: 1, md: 2, lg: 2 } as const;

function WhenDue({ form: { draft, patch, errors, fieldRef } }: { readonly form: DeliverableForm }) {
  return (
    <Grid columns={TWO} gap={4}>
      <DateInput
        label={LABELS.day}
        value={draft.day}
        onChange={(day) => patch({ day })}
        errorText={errors.day}
        ref={fieldRef("day")}
        testID="deliverable-day"
      />
      <TimeInput
        label={LABELS.time}
        value={draft.time}
        onChange={(time) => patch({ time })}
        errorText={errors.time}
        ref={fieldRef("time")}
        testID="deliverable-time"
      />
    </Grid>
  );
}

function DeliverableFields({ form }: { readonly form: DeliverableForm }) {
  const { draft, patch, errors, functions, fieldRef } = form;
  return (
    <Stack gap={4}>
      <Input
        label={LABELS.title}
        required
        placeholder="e.g. The wedding album"
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        errorText={errors.title}
        maxLength={TITLE_MAX}
        ref={fieldRef("title")}
        testID="deliverable-title"
      />
      {functions.length > 1 ? (
        <Select
          label="Function"
          value={draft.functionId}
          options={functions}
          onChange={(functionId) => patch({ functionId })}
          testID="deliverable-function"
        />
      ) : null}
      <WhenDue form={form} />
      <Input
        label="Notes"
        multiline
        value={draft.notes}
        onChangeText={(notes) => patch({ notes })}
        placeholder="e.g. Forty pages, cloth cover"
        helpText="Only the team reads it"
        maxLength={NOTES_MAX}
        testID="deliverable-notes"
      />
    </Stack>
  );
}

/**
 * Write down one thing a vendor brings, or change it (TW-63, D-335). Only its name must be given.
 *
 *   <DeliverableSheet projectId={wedding.id} option={option} target={target} onClose={close} />
 */
export function DeliverableSheet(props: DeliverableSheetProps) {
  const form = useDeliverableForm(props);
  const { isNew } = form;
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={isNew ? `Something ${props.option.vendor.name} brings` : "Change it"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="deliverable-save">
          {isNew ? "Add it" : "Save"}
        </Button>
      }
      testID="deliverable-sheet"
    >
      <DeliverableFields form={form} />
    </Sheet>
  );
}
