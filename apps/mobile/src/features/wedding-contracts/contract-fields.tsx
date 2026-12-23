import type { ContractParty } from "@ampm/core";
import { Checkbox, DateInput, Input, InternalPanel, Row, Select, Stack, Text } from "@ampm/ui";

import { lineChip, lineDetail } from "@/features/wedding-budget/budget.format";

import { CONTRACT_LABELS as LABELS } from "./contract-form";
import type { ContractForm } from "./use-contract-form";

const TEXT_MAX = 255;
const NOTES_MAX = 10_000;

interface FormOf {
  readonly form: ContractForm;
}

/** Who a contract with a hotel or a vendor is with; one with the client is with the wedding's own. */
function OtherSide({ form }: FormOf) {
  const { party, draft, patch, errors, hotels, isSettled, fieldRef } = form;
  if (party === "hotel") {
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
        testID="contract-hotel"
      />
    );
  }
  if (party !== "vendor") return null;
  return (
    <Input
      label={LABELS.vendorName}
      required
      placeholder="e.g. Monsoon Frames"
      value={draft.vendorName}
      onChangeText={(vendorName) => patch({ vendorName })}
      errorText={errors.vendorName}
      maxLength={TEXT_MAX}
      disabled={isSettled}
      ref={fieldRef("vendorName")}
      testID="contract-vendor"
    />
  );
}

const AMOUNT_HELP: Readonly<Record<ContractParty, string>> = {
  client: "In rupees: what the client pays AMPM, taxes included",
  hotel: "In rupees: what AMPM pays them, taxes included",
  vendor: "In rupees: what AMPM pays them, taxes included",
};

function AmountField({ form: { party, draft, patch, errors, isSettled, fieldRef } }: FormOf) {
  return (
    <Input
      label={LABELS.amount}
      required
      prefix="₹"
      placeholder="e.g. 500000"
      value={draft.amount}
      onChangeText={(amount) => patch({ amount })}
      keyboardType="decimal-pad"
      helpText={AMOUNT_HELP[party]}
      errorText={errors.amount}
      disabled={isSettled}
      ref={fieldRef("amount")}
      testID="contract-amount"
    />
  );
}

/** The days it runs over; either may be left out. */
function DayFields({ form: { draft, patch, errors, isSettled, fieldRef } }: FormOf) {
  const { startDate, endDate } = draft;
  return (
    <Row gap={3} align="start" wrap>
      <DateInput
        label={LABELS.startDate}
        value={startDate}
        onChange={(day) => patch({ startDate: day })}
        errorText={errors.startDate}
        disabled={isSettled}
        className="min-w-48 flex-1"
        ref={fieldRef("startDate")}
        testID="contract-start"
      />
      <DateInput
        label={LABELS.endDate}
        value={endDate}
        onChange={(day) => patch({ endDate: day })}
        earliest={startDate || undefined}
        opensAt={startDate || undefined}
        errorText={errors.endDate}
        disabled={isSettled}
        className="min-w-48 flex-1"
        ref={fieldRef("endDate")}
        testID="contract-end"
      />
    </Row>
  );
}

const TITLE_HINT: Readonly<Record<ContractParty, string>> = {
  client: "e.g. Planning the wedding",
  hotel: "e.g. Rooms and the hall",
  vendor: "e.g. Photography and film",
};

/** Who it is with, what it is for, the days it runs over and what the client pays: settled once it is signed. */
export function TermFields({ form }: FormOf) {
  const { party, draft, patch, errors, isSettled, fieldRef } = form;
  return (
    <>
      <OtherSide form={form} />
      <Input
        label={LABELS.title}
        required
        placeholder={TITLE_HINT[party]}
        value={draft.title}
        onChangeText={(title) => patch({ title })}
        errorText={errors.title}
        maxLength={TEXT_MAX}
        disabled={isSettled}
        ref={fieldRef("title")}
        testID="contract-title"
      />
      <DayFields form={form} />
      {party === "client" ? <AmountField form={form} /> : null}
    </>
  );
}

/** Which lines of the budget it pays for, one line on one contract. */
export function LinesField({ form: { party, draft, patch, lines, linesHint } }: FormOf) {
  if (party === "client") return null;
  const { lineIds } = draft;
  const tick = (id: string, isOn: boolean): void =>
    patch({ lineIds: isOn ? [...lineIds, id] : lineIds.filter((each) => each !== id) });
  return (
    <Stack gap={1} testID="contract-lines">
      <Text variant="label">What it pays for</Text>
      <Text tone="muted" className="text-md">
        {linesHint}
      </Text>
      {lines.map((line) => (
        <Checkbox
          key={line.id}
          checked={lineIds.includes(line.id)}
          onCheckedChange={(isOn) => tick(line.id, isOn)}
          label={line.title}
          description={`${lineDetail(line, "function")}. ${lineChip(line).label}`}
          testID={`contract-line-${line.id}`}
        />
      ))}
    </Stack>
  );
}

/** What only the team reads: what AMPM pays a hotel or a vendor, and notes. */
export function InternalFields({ form }: FormOf) {
  const { party, draft, patch } = form;
  return (
    <InternalPanel>
      {party === "client" ? null : <AmountField form={form} />}
      <Input
        label="Notes"
        value={draft.notes}
        onChangeText={(notes) => patch({ notes })}
        multiline
        maxLength={NOTES_MAX}
        testID="contract-notes"
      />
    </InternalPanel>
  );
}
