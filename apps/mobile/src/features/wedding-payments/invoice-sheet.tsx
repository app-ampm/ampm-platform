import { useUpdateInvoice, useWriteInvoice } from "@ampm/api-client";
import type { PaymentMilestone } from "@ampm/core";
import { Button, Callout, Sheet, Stack, Text } from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { InvoiceAmount, InvoiceDays, InvoiceInternal, NumberField } from "./invoice-fields";
import {
  checkInvoice,
  draftFromInvoice,
  INVOICE_FIELD_ORDER,
  INVOICE_LABELS,
  invoiceBody,
  invoiceChanges,
} from "./invoice-form";

export interface InvoiceSheetProps {
  readonly projectId: string;
  /** The part whose invoice is written, or changed where it has one; null while the sheet is closed. */
  readonly milestone: PaymentMilestone | null;
  readonly onClose: () => void;
}

const NONE = { invoice: null, amount: null, dueDate: null } as const;

/** The draft, its checks and the save: a new one asks for what its part does until somebody says otherwise. */
function useInvoiceForm({ projectId, milestone, onClose }: InvoiceSheetProps) {
  const isOpen = milestone !== null;
  const shown = useLast(milestone);
  const invoice = shown?.invoice ?? null;
  const write = useWriteInvoice(projectId, shown?.id ?? "");
  const update = useUpdateInvoice(projectId, invoice?.id ?? "");
  const change = useSheetChange(onClose);
  const sheet = useSheetDraft(isOpen, shown ?? NONE, draftFromInvoice);
  const { blocked, fieldRef } = useBlockedSave(INVOICE_LABELS, INVOICE_FIELD_ORDER);
  const { draft, patch, showErrors, setShowErrors } = sheet;
  const isPending = write.isPending || update.isPending;
  const submit = (): void => {
    if (!milestone || isPending) return;
    const errors = checkInvoice(draft);
    setShowErrors(hasErrors(errors));
    if (blocked(errors)) return;
    if (!milestone.invoice) {
      const title = "Written down. Attach its file, then send it.";
      return change(write, invoiceBody(draft), () => ({ title, tone: "success" }));
    }
    const body = invoiceChanges(draft, milestone);
    if (Object.keys(body).length === 0) return onClose();
    change(update, body, () => ({ title: "The invoice is saved", tone: "success" }));
  };
  const isSettled = invoice !== null && invoice.status !== "draft";
  const errors = showErrors ? checkInvoice(draft) : {};
  return { shown, invoice, draft, patch, errors, fieldRef, isSettled, isPending, submit };
}

/**
 * Write down the invoice of one part, made in the accounts software, or change it while it is a draft (TW-81,
 * D-325). Once the family has it only the team's notes change.
 *
 *   <InvoiceSheet projectId={wedding.id} milestone={milestone} onClose={close} />
 */
export function InvoiceSheet(props: InvoiceSheetProps) {
  const form = useInvoiceForm(props);
  const isNew = form.invoice === null;
  return (
    <Sheet
      open={props.milestone !== null}
      onClose={props.onClose}
      title={isNew ? "Write down its invoice" : "Change the invoice"}
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="invoice-save">
          {isNew ? "Write it down" : "Save"}
        </Button>
      }
      testID="invoice-sheet"
    >
      <Stack gap={4}>
        {isNew ? (
          <Text tone="muted">
            {`For “${form.shown?.name ?? ""}”. Make the invoice in the accounts software first, then copy here what’s printed on it. The family sees nothing until you send it.`}
          </Text>
        ) : null}
        {form.isSettled ? (
          <Callout kind="info" title="The family has this invoice">
            What’s printed on it stays. To change that, cancel it and write another.
          </Callout>
        ) : null}
        <NumberField form={form} example="e.g. AMPM/26-27/018" />
        <InvoiceAmount form={form} />
        <InvoiceDays form={form} />
        <InvoiceInternal form={form} />
      </Stack>
    </Sheet>
  );
}
