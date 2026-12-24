import type { ReactNode } from "react";

import { DateInput, Input, InternalPanel, Row } from "@ampm/ui";

import type { BlockedSave } from "@/features/hotels-admin/use-sheet-form";

import {
  INVOICE_LABELS as LABELS,
  type InvoiceDraft,
  type InvoiceErrors,
  type InvoiceField,
} from "./invoice-form";

const NUMBER_MAX = 100;
const NOTES_MAX = 10_000;

export interface InvoiceFieldsForm {
  readonly draft: InvoiceDraft;
  readonly patch: (next: Partial<InvoiceDraft>) => void;
  /** None until a save has been blocked. */
  readonly errors: Partial<InvoiceErrors>;
  readonly fieldRef: BlockedSave<InvoiceField>["fieldRef"];
  /** What is printed on it stands, so only the notes change. */
  readonly isSettled: boolean;
}

interface FormOf {
  readonly form: InvoiceFieldsForm;
}

/** The number printed on it, with an example of its own kind: AMPM's, or a supplier's. */
export function NumberField({ form, example }: FormOf & { readonly example: string }) {
  const { draft, patch, errors, fieldRef, isSettled } = form;
  return (
    <Input
      label={LABELS.number}
      required
      placeholder={example}
      value={draft.number}
      onChangeText={(number) => patch({ number })}
      errorText={errors.number}
      maxLength={NUMBER_MAX}
      disabled={isSettled}
      ref={fieldRef("number")}
      testID="invoice-number"
    />
  );
}

/** What is to be paid of it, tax and all. */
export function InvoiceAmount({ form }: FormOf) {
  const { draft, patch, errors, fieldRef, isSettled } = form;
  return (
    <Input
      label={LABELS.amount}
      required
      prefix="₹"
      placeholder="e.g. 1250000"
      value={draft.amount}
      onChangeText={(amount) => patch({ amount })}
      keyboardType="decimal-pad"
      helpText="In rupees, taxes included, as printed on it"
      errorText={errors.amount}
      disabled={isSettled}
      ref={fieldRef("amount")}
      testID="invoice-amount"
    />
  );
}

/** Its own date and the day it is due, side by side where there is room. */
export function InvoiceDays({ form, latest }: FormOf & { readonly latest?: string | undefined }) {
  const { draft, patch, errors, fieldRef, isSettled } = form;
  const { issueDate, dueDate } = draft;
  return (
    <Row gap={3} align="start" wrap>
      <DateInput
        label={LABELS.issueDate}
        required
        value={issueDate}
        onChange={(day) => patch({ issueDate: day })}
        latest={latest}
        errorText={errors.issueDate}
        disabled={isSettled}
        className="min-w-48 flex-1"
        ref={fieldRef("issueDate")}
        testID="invoice-date"
      />
      <DateInput
        label={LABELS.dueDate}
        required
        value={dueDate}
        onChange={(day) => patch({ dueDate: day })}
        earliest={issueDate || undefined}
        opensAt={dueDate || issueDate || undefined}
        errorText={errors.dueDate}
        disabled={isSettled}
        className="min-w-48 flex-1"
        ref={fieldRef("dueDate")}
        testID="invoice-due"
      />
    </Row>
  );
}

/** What only the team reads of it: notes, and for a supplier's what AMPM pays, handed in. */
export function InvoiceInternal({ form, children }: FormOf & { readonly children?: ReactNode }) {
  const { draft, patch } = form;
  return (
    <InternalPanel>
      {children}
      <Input
        label="Notes"
        value={draft.notes}
        onChangeText={(notes) => patch({ notes })}
        multiline
        maxLength={NOTES_MAX}
        testID="invoice-notes"
      />
    </InternalPanel>
  );
}
