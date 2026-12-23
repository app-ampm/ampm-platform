import { indiaDay } from "@ampm/core";
import { Button, Callout, Input, Select, Sheet, Stack } from "@ampm/ui";

import { BILL_LABELS as LABELS } from "./bill-form";
import { InvoiceAmount, InvoiceDays, InvoiceInternal, NumberField } from "./invoice-fields";
import { useBillForm, type BillForm, type BillSheetProps } from "./use-bill-form";

const VENDOR_MAX = 255;

interface FormOf {
  readonly form: BillForm;
}

/** Who it is from: one of the wedding's hotels, or a vendor by name. */
function Sender({ form }: FormOf) {
  const { side, draft, patch, errors, hotels, isSettled, fieldRef } = form;
  if (side === "vendor") {
    return (
      <Input
        label={LABELS.vendorName}
        required
        placeholder="e.g. Monsoon Frames"
        value={draft.vendorName}
        onChangeText={(vendorName) => patch({ vendorName })}
        errorText={errors.vendorName}
        maxLength={VENDOR_MAX}
        disabled={isSettled}
        ref={fieldRef("vendorName")}
        testID="bill-vendor"
      />
    );
  }
  return (
    <Select
      label={LABELS.hotelId}
      required
      value={draft.hotelId === "" ? null : draft.hotelId}
      options={hotels}
      onChange={(hotelId) => patch({ hotelId })}
      placeholder={hotels.length > 0 ? "Choose one" : "Add a hotel to the wedding first"}
      helpText="One of the wedding’s hotels"
      errorText={errors.hotelId}
      disabled={isSettled || hotels.length === 0}
      testID="bill-hotel"
    />
  );
}

function BillFields({ form }: FormOf) {
  const { draft, patch, lines } = form;
  return (
    <>
      <Sender form={form} />
      <NumberField form={form} example="e.g. INV-2045" />
      <InvoiceDays form={form} latest={indiaDay(new Date())} />
      <Select
        label="What it’s for"
        value={draft.lineId}
        options={lines}
        onChange={(lineId) => patch({ lineId })}
        helpText="On a line of the budget, it’s written down there as spent too"
        testID="bill-line"
      />
      <InvoiceInternal form={form}>
        <InvoiceAmount form={form} />
      </InvoiceInternal>
    </>
  );
}

/**
 * Write down what a hotel or a vendor asks AMPM to pay, or put it right (TW-81, D-325). Once some of it is paid what
 * is printed on it stands; its line and the notes still change.
 *
 *   <BillSheet wedding={wedding} target="vendor" onClose={close} />
 */
export function BillSheet(props: BillSheetProps) {
  const form = useBillForm(props);
  return (
    <Sheet
      open={props.target !== null}
      onClose={props.onClose}
      title={form.isNew ? "Write down an invoice" : "Change the invoice"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="bill-save">
          {form.isNew ? "Write it down" : "Save"}
        </Button>
      }
      testID="bill-sheet"
    >
      <Stack gap={4}>
        {form.isSettled ? (
          <Callout kind="info" title="Some of it is paid">
            What’s printed on it stays as it is. Its line and the notes can still change.
          </Callout>
        ) : null}
        <BillFields form={form} />
      </Stack>
    </Sheet>
  );
}
