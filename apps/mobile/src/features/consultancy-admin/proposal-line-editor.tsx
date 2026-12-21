import { View } from "react-native";

import { Button, Card, InternalPanel, Row, Select, Stack, Text } from "@ampm/ui";

import { RATE_ITEM_OPTIONS, textError, type ChoiceOption } from "./consultancy-admin.form";
import { AmountInput, ChoiceSegments, FormInput } from "./consultancy-admin.form-widgets";
import { quantityError, type LineDraft, type LinePatch } from "./proposal-draft";

type Visibility = "client" | "internal";

const VISIBILITY_OPTIONS: ReadonlyArray<ChoiceOption<Visibility>> = [
  { value: "client", label: "Client sees it" },
  { value: "internal", label: "Only the team" },
];

function visibilityOf(clientVisible: boolean | null): Visibility | null {
  if (clientVisible === null) return null;
  return clientVisible ? "client" : "internal";
}

/** A line field's test id: `proposal-line-2-total`. */
const fieldId = (position: number, field: string): string => `proposal-line-${position}-${field}`;

export interface ProposalLineEditorProps {
  readonly position: number;
  readonly line: LineDraft;
  /** Over the line's amount while the client sees it: "Ananya pays". */
  readonly payer: string;
  readonly isDisabled: boolean;
  /** Folds the line back to how it reads; given once everything in it is filled in. */
  readonly onDone: (() => void) | undefined;
  readonly onRemove: () => void;
  readonly onChange: (patch: LinePatch) => void;
}

/**
 * One line of a proposal being written (TW-28): what it is, how many at what each, its amount, and who
 * sees it, chosen on purpose. A line kept to the team moves into the internal panel, since its amounts
 * never reach the client.
 */
export function ProposalLineEditor(props: ProposalLineEditorProps) {
  const testID = `proposal-line-${props.position}`;
  if (props.line.clientVisible === false) {
    return (
      <InternalPanel testID={testID}>
        <LineBody {...props} />
      </InternalPanel>
    );
  }
  return (
    <Card tone="flat" padding="none" className="rounded-lg px-4 py-3.5 md:px-5" testID={testID}>
      <LineBody {...props} />
    </Card>
  );
}

function LineBody(props: ProposalLineEditorProps) {
  const { position, line, isDisabled, onChange } = props;
  return (
    <Stack gap={3}>
      <Text weight="extrabold" tone="primary">{`Line ${position}`}</Text>
      <WhatItIs {...props} />
      <WhatItCosts {...props} />
      <ChoiceSegments
        label="Who sees this line"
        required
        options={VISIBILITY_OPTIONS}
        selected={visibilityOf(line.clientVisible)}
        onSelect={(visibility) => onChange({ clientVisible: visibility === "client" })}
        disabled={isDisabled}
        className="bg-surface"
        testID={fieldId(position, "visibility")}
      />
      <LineButtons {...props} />
    </Stack>
  );
}

/** Folds the line once it is whole, or takes it off the proposal. */
function LineButtons({ position, isDisabled, onDone, onRemove }: ProposalLineEditorProps) {
  return (
    <Row gap={2} wrap align="center">
      <Button
        variant="highlight"
        size="sm"
        disabled={isDisabled || onDone === undefined}
        accessibilityLabel={`Done with line ${position}`}
        onPress={onDone}
      >
        Done
      </Button>
      <Button
        variant="ghost"
        size="sm"
        icon="trash"
        disabled={isDisabled}
        accessibilityLabel={`Remove line ${position}`}
        onPress={onRemove}
      >
        Remove
      </Button>
    </Row>
  );
}

function WhatItIs({ position, line, isDisabled, onChange }: ProposalLineEditorProps) {
  return (
    <View className="gap-3 md:flex-row md:items-start">
      <FormInput
        label="Description"
        required
        className="md:flex-1"
        testID={fieldId(position, "description")}
        value={line.description}
        onChangeText={(description) => onChange({ description })}
        placeholder="Deluxe rooms, 2 nights"
        error={textError(line.description, "Describe the line")}
      />
      <Select
        label="Kind"
        required
        className="md:w-52"
        value={line.itemType}
        options={RATE_ITEM_OPTIONS}
        onChange={(itemType) => onChange({ itemType })}
        placeholder="Choose one"
        sheetTitle="What kind of line is it?"
        disabled={isDisabled}
        testID={fieldId(position, "kind")}
      />
    </View>
  );
}

/** How many, at what each, and the line's own total: the client's to pay, or AMPM's. */
function WhatItCosts({ position, line, payer, onChange }: ProposalLineEditorProps) {
  return (
    <View className="gap-3 md:flex-row md:items-start">
      <Row gap={3} align="start" className="md:flex-1">
        <FormInput
          label="Count"
          required
          className="w-24"
          testID={fieldId(position, "quantity")}
          value={line.quantity}
          onChangeText={(quantity) => onChange({ quantity })}
          placeholder="1"
          keyboardType="number-pad"
          error={quantityError(line.quantity)}
        />
        <AmountInput
          label="Each"
          field="price of one"
          required
          className="min-w-0 flex-1"
          testID={fieldId(position, "unit")}
          value={line.unitAmount}
          onChangeText={(unitAmount) => onChange({ unitAmount })}
          placeholder="0"
        />
      </Row>
      <AmountInput
        label={line.clientVisible === false ? "It costs us" : payer}
        field="line total"
        required
        className="md:flex-1"
        testID={fieldId(position, "total")}
        value={line.totalAmount}
        onChangeText={(totalAmount) => onChange({ totalAmount })}
        placeholder="0"
      />
    </View>
  );
}
