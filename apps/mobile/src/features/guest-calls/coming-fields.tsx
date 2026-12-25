import type { Household } from "@ampm/core";
import { FilterChip, Row, SegmentedControl, Stack, Text } from "@ampm/ui";

import { AnswerRows } from "@/features/guests/answer-rows";
import { functionLook } from "@/features/wedding-functions/function-look";

import { stillOpen, type Coming, type StillOpen } from "./call-form";
import type { CallForm } from "./use-call-form";

interface FieldsProps {
  readonly household: Household;
  readonly form: CallForm;
}

const choicesFor = (
  people: number,
): readonly { readonly value: Coming; readonly label: string }[] => [
  { value: "yes", label: people === 1 ? "Yes" : `Yes, ${people}` },
  { value: "some", label: people === 1 ? "In part" : "Some" },
  { value: "no", label: "No" },
];

/** The functions that are still open, all on: a press takes one off. */
function ToWhich({ form, functions }: Pick<FieldsProps, "form"> & Pick<StillOpen, "functions">) {
  const { without } = form.draft;
  const toggle = (id: string): void =>
    form.patch({
      without: without.includes(id) ? without.filter((one) => one !== id) : [...without, id],
    });
  return (
    <Stack gap={2}>
      <Text variant="label">To which?</Text>
      <Row gap={2} wrap>
        {functions.map(({ functionId, name, kind }) => (
          <FilterChip
            key={functionId}
            kind="filter"
            of={functionLook({ key: kind }).colour}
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
 * Whether they come (Admin-Calls): all of them, some of them or nobody, and to which functions. Only what is still open
 * is asked, and only "Some" shows the answers they gave before.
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
    <Stack gap={4}>
      <Stack gap={2}>
        <Text variant="subheading" accessibilityRole="header">
          Are they coming?
        </Text>
        <SegmentedControl
          fullWidth
          accessibilityLabel="Are they coming?"
          options={choicesFor(people)}
          value={coming ?? ""}
          onChange={(value) => form.patch({ coming: value as Coming })}
          testID="call-coming"
        />
      </Stack>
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
