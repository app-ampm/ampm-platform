import type { Household } from "@ampm/core";
import { FilterChip, Row, Stack, Text } from "@ampm/ui";

import { AnswerRows } from "@/features/guests/answer-rows";

import { stillOpen, type StillOpen } from "./call-form";
import { ChoiceRows } from "./choice-rows";
import { comingChoices } from "./guest-calls.format";
import type { CallForm } from "./use-call-form";

interface FieldsProps {
  readonly household: Household;
  readonly form: CallForm;
}

/** The functions that are still open, all on: a press takes one off. */
function ToWhich({ form, functions }: Pick<FieldsProps, "form"> & Pick<StillOpen, "functions">) {
  const { without } = form.draft;
  const toggle = (id: string): void =>
    form.patch({
      without: without.includes(id) ? without.filter((one) => one !== id) : [...without, id],
    });
  return (
    <Stack gap={2} role="group" accessibilityLabel="To which?">
      <Text variant="label">To which?</Text>
      <Row gap={2} wrap>
        {functions.map(({ functionId, name }) => (
          <FilterChip
            key={functionId}
            kind="filter"
            label={name}
            selected={!without.includes(functionId)}
            onPress={() => toggle(functionId)}
            testID={`call-to-${functionId}`}
          />
        ))}
      </Row>
    </Stack>
  );
}

/**
 * Whether they come (ACalls): all of them, some of them or nobody, and to which functions. Only what is still open is
 * asked, and only "Some" shows the answers they gave before.
 *
 *   <ComingFields household={household} form={form} />
 */
export function ComingFields({ household, form }: FieldsProps) {
  const { people, functions } = stillOpen(household);
  const { coming, answers } = form.draft;
  if (functions.length === 0) {
    return <Text tone="muted">Nothing is open: they answered for all they are asked to.</Text>;
  }
  return (
    <Stack gap={4.5}>
      <ChoiceRows
        label="Are they coming?"
        rows={comingChoices(people, functions.length).map((choice) => ({
          ...choice,
          testID: `call-coming-${choice.value}`,
        }))}
        value={coming}
        onChange={(value) => form.patch({ coming: value })}
        testID="call-coming"
      />
      {coming === "yes" && functions.length > 1 ? (
        <ToWhich form={form} functions={functions} />
      ) : null}
      {coming === "some" ? (
        <AnswerRows
          household={household}
          answers={answers}
          onChange={(next) => form.patch({ answers: next })}
        />
      ) : null}
    </Stack>
  );
}
