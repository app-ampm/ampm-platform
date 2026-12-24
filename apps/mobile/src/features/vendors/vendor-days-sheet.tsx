import { indiaDay } from "@ampm/core";
import { Button, DateInput, Grid, Input, Select, Sheet, Stack } from "@ampm/ui";

import { useDaysForm, type DaysSheetProps } from "./use-days-form";
import { VENDOR_DAYS_OPTIONS } from "./vendors.format";

export type { DaysTarget } from "./vendor-days-form";

const TWO = { base: 1, md: 2, lg: 2 } as const;

type FieldsProps = Pick<ReturnType<typeof useDaysForm>, "draft" | "patch" | "errors" | "fieldRef">;

function DayFields({ draft, patch, errors }: FieldsProps) {
  const today = indiaDay(new Date());
  return (
    <Grid columns={TWO} gap={4}>
      <DateInput
        label="First day"
        value={draft.dateFrom}
        onChange={(dateFrom) => patch({ dateFrom })}
        earliest={today}
        errorText={errors?.dateFrom}
        required
        testID="vendor-days-from"
      />
      <DateInput
        label="Last day"
        value={draft.dateTo}
        onChange={(dateTo) => patch({ dateTo })}
        earliest={draft.dateFrom || today}
        opensAt={draft.dateFrom}
        helpText="Leave it empty for one day"
        errorText={errors?.dateTo}
        testID="vendor-days-to"
      />
    </Grid>
  );
}

function WordFields({ draft, patch, errors, fieldRef }: FieldsProps) {
  return (
    <>
      <Select
        label="What they said"
        value={draft.status}
        options={VENDOR_DAYS_OPTIONS}
        onChange={(status) => patch({ status })}
        placeholder="Choose one"
        errorText={errors?.status}
        required
        ref={fieldRef("status")}
        testID="vendor-days-status"
      />
      <Input
        label="Who said so"
        value={draft.source}
        onChangeText={(source) => patch({ source })}
        placeholder="e.g. Farhan, on the phone"
        errorText={errors?.source}
        maxLength={255}
        ref={fieldRef("source")}
        testID="vendor-days-source"
      />
      <Input
        label="Note"
        value={draft.note}
        onChangeText={(note) => patch({ note })}
        errorText={errors?.note}
        multiline
        ref={fieldRef("note")}
        testID="vendor-days-note"
      />
    </>
  );
}

/**
 * Write down what a vendor said of some days, or change it (TW-61, GP-21). Saving counts as hearing it today, unless
 * only the note was put right.
 *
 *   <VendorDaysSheet vendorId={id} target="new" onClose={close} />
 */
export function VendorDaysSheet(props: DaysSheetProps) {
  const form = useDaysForm(props);
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={form.isNew ? "Days they told us about" : "Change these days"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="vendor-days-save">
          {form.isNew ? "Write them down" : "Save"}
        </Button>
      }
      testID="vendor-days-sheet"
    >
      <Stack gap={4}>
        <DayFields {...form} />
        <WordFields {...form} />
      </Stack>
    </Sheet>
  );
}
